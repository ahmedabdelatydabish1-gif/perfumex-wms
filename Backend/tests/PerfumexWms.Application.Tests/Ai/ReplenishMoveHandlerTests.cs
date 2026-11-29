using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Ai.Handlers;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Ai;

/// <summary>
/// tasks20 T095, T098: the replenishment need names any open task, and replenish.move checks the stock again and creates the
/// task. The stock itself moves later, through the stock posting service, when the operator scans the task (checked live).
/// </summary>
public class ReplenishMoveHandlerTests
{
    private sealed record World(TestDbContext Db, ReplenishMoveHandler Handler, ReplenishmentEngine Engine, Guid WarehouseId, Guid ItemId, Guid ReserveId, Guid PickFaceId, Guid OtherWarehouseLocationId);

    private static async Task<World> SetupAsync(decimal reserveQuantity = 170, decimal reserved = 0)
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var other = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-2", "Other", "Distribution");
        var uom = new Uom("EA", "Each");
        var available = new StockStatus("AVL", "Available", "متاح", isAvailable: true);
        var item = new Item("PF-ARM-001", "Armani Code 100 ml", "أرماني كود", null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, Guid.NewGuid());
        var reserve = new Location(warehouse.Id, "A-01-04", "Reserve", "Ambient");
        var pickFace = new Location(warehouse.Id, "A-01-01", "Pick face", "Ambient");
        var elsewhere = new Location(other.Id, "B-01-01", "Other warehouse", "Ambient");
        db.AddRange(warehouse, other, uom, available, item, reserve, pickFace, elsewhere);
        db.StockBalances.Add(new StockBalance(warehouse.Id, reserve.Id, item.Id, available.Id, uom.Id, reserveQuantity, allocatedQuantity: reserved));
        db.ReplenishmentRules.Add(new ReplenishmentRule(warehouse.Id, pickFace.Id, item.Id, "MinMax", 20, 120, 120));
        await db.SaveChangesAsync();
        var engine = new ReplenishmentEngine(db, new SystemCurrentUser(), null!);
        return new World(db, new ReplenishMoveHandler(engine), engine, warehouse.Id, item.Id, reserve.Id, pickFace.Id, elsewhere.Id);
    }

    private static JsonElement Params(World w, decimal quantity, Guid? from = null, Guid? to = null) => JsonSerializer.SerializeToElement(new
    {
        warehouseId = w.WarehouseId, itemId = w.ItemId, fromLocationId = from ?? w.ReserveId, toLocationId = to ?? w.PickFaceId, quantity,
    });

    [Fact]
    public async Task The_need_comes_from_the_rule_and_the_reserve_stock()
    {
        var w = await SetupAsync();
        using var _ = w.Db;
        var need = Assert.Single(await w.Engine.EvaluateNeedsAsync(w.WarehouseId));
        Assert.Equal("PF-ARM-001", need.ItemSku);
        Assert.Equal("Armani Code 100 ml", need.ItemName);
        Assert.Equal(0, need.DestinationQuantity);
        Assert.Equal(120, need.ProposedQuantity);
        Assert.Equal("A-01-04", need.SourceLocationCode);
        Assert.Null(need.OpenTaskNumber);
    }

    [Fact]
    public async Task Valid_parameters_pass_and_executing_creates_one_pending_task_without_moving_stock()
    {
        var w = await SetupAsync();
        using var _ = w.Db;
        Assert.Empty(await w.Handler.ValidateAsync(Params(w, 120), CancellationToken.None));

        var result = await w.Handler.ExecuteAsync(Params(w, 120), CancellationToken.None);

        var task = Assert.Single(await w.Db.ReplenishmentTasks.ToListAsync());
        Assert.Equal("Pending", task.Status);
        Assert.Equal(120, task.RequestedQuantity);
        Assert.Equal(w.ReserveId, task.SourceLocationId);
        Assert.Equal(w.PickFaceId, task.DestinationLocationId);
        Assert.Contains(task.TaskNumber, result);
        // No stock moved yet: the reserve still holds everything, nothing is in the pick face.
        Assert.Equal(170, (await w.Db.StockBalances.SingleAsync()).Quantity);
        // The next evaluation names the open task, so the agent does not propose the same move again.
        Assert.Equal(task.TaskNumber, (await w.Engine.EvaluateNeedsAsync(w.WarehouseId)).Single().OpenTaskNumber);
    }

    [Theory]
    [InlineData(171, "less than")] // more than the reserve holds
    [InlineData(0, "more than zero")]
    public async Task The_quantity_is_checked_against_the_free_stock(decimal quantity, string problem)
    {
        var w = await SetupAsync();
        using var _ = w.Db;
        var problems = await w.Handler.ValidateAsync(Params(w, quantity), CancellationToken.None);
        Assert.Contains(problems, p => p.Contains(problem, StringComparison.Ordinal));
    }

    [Fact]
    public async Task Reserved_stock_is_not_free()
    {
        var w = await SetupAsync(reserveQuantity: 170, reserved: 100);
        using var _ = w.Db;
        Assert.NotEmpty(await w.Handler.ValidateAsync(Params(w, 120), CancellationToken.None));
        Assert.Empty(await w.Handler.ValidateAsync(Params(w, 70), CancellationToken.None));
    }

    [Fact]
    public async Task Locations_must_be_in_the_warehouse_and_differ()
    {
        var w = await SetupAsync();
        using var _ = w.Db;
        Assert.Contains(await w.Handler.ValidateAsync(Params(w, 10, to: w.OtherWarehouseLocationId), CancellationToken.None), p => p.Contains("not in this warehouse"));
        Assert.Contains(await w.Handler.ValidateAsync(Params(w, 10, to: w.ReserveId), CancellationToken.None), p => p.Contains("must differ"));
    }

    [Fact]
    public async Task A_second_task_for_the_same_location_is_refused()
    {
        var w = await SetupAsync();
        using var _ = w.Db;
        await w.Handler.ExecuteAsync(Params(w, 50), CancellationToken.None);
        Assert.Contains(await w.Handler.ValidateAsync(Params(w, 50), CancellationToken.None), p => p.Contains("already refills"));
        await Assert.ThrowsAsync<AppException>(() => w.Engine.CreateTaskAsync(new CreateReplenishmentTaskRequest(w.WarehouseId, w.ItemId, w.ReserveId, w.PickFaceId, 50)));
    }

    [Fact]
    public async Task Malformed_parameters_are_problems_not_exceptions()
    {
        var w = await SetupAsync();
        using var _ = w.Db;
        var problems = await w.Handler.ValidateAsync(JsonSerializer.SerializeToElement(new { itemId = "x", quantity = "ten" }), CancellationToken.None);
        Assert.Contains(problems, p => p.Contains("'warehouseId' is required"));
        Assert.Contains(problems, p => p.Contains("'itemId' must be a GUID"));
        Assert.Contains(problems, p => p.Contains("'quantity' must be a number"));
    }
}
