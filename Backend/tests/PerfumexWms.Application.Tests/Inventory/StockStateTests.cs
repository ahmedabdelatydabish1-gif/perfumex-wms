using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Inventory;

/// <summary>
/// tasks20 T132 (F27): the stock states available, quarantine, reserved, damaged, sample and return. Stock moves into a state
/// only through the ledger (a status change), and only Available stock is available to sell and to allocate.
/// </summary>
public sealed class StockStateTests
{
    private sealed record World(TestDbContext Db, StockPostingService Posting, AllocationService Allocation, SalesOrderService Orders,
        Warehouse Warehouse, Location A, Item Item, Batch Batch, Uom Uom, Customer Customer, Dictionary<string, StockStatus> States);

    private static readonly (string Code, bool Available)[] Codes =
    [
        (StockStatus.Available, true), (StockStatus.Quarantined, false), (StockStatus.Reserved, false),
        (StockStatus.Damaged, false), (StockStatus.Sample, false), (StockStatus.Returned, false),
    ];

    private static async Task<World> SeedAsync()
    {
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(x => x.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var uom = new Uom("PCS", "Piece");
        var tracking = new TrackingMethod("BATCH_EXPIRY", "Batch + Expiry");
        var states = Codes.ToDictionary(c => c.Code, c => new StockStatus(c.Code, c.Code, null, isAvailable: c.Available));
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var a = new Location(warehouse.Id, "A-01-01", "A", "Ambient");
        var item = new Item("PF-1", "Amber Night", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, tracking.Id);
        item.SetListPrice(100m);
        var batch = new Batch("B-1", item.Id, expiryDate: DateTime.UtcNow.AddYears(2), qcStatus: "Released");
        var customer = new Customer("CUS-1", "Al Noor Trading");
        db.AddRange(uom, tracking, warehouse, a, item, batch, customer);
        db.AddRange(states.Values);
        db.StockBalances.Add(new StockBalance(warehouse.Id, a.Id, item.Id, states[StockStatus.Available].Id, uom.Id, 50, batchId: batch.Id));
        await db.SaveChangesAsync();
        var posting = new StockPostingService(db, new SystemCurrentUser(), new UomConversionService(db));
        return new World(db, posting, new AllocationService(db), new SalesOrderService(db), warehouse, a, item, batch, uom, customer, states);
    }

    private static Task MoveAsync(World w, string toState, decimal qty) => w.Posting.PostTransactionAsync(new PostStockRequest(
        TransactionNumber: $"SC-{Guid.NewGuid():N}"[..12], TransactionType: "StatusChange", Reason: $"to {toState}", Items:
        [
            new PostStockItemRequest(w.Item.Id, qty, w.Uom.Id, BatchId: w.Batch.Id, FromWarehouseId: w.Warehouse.Id, ToWarehouseId: w.Warehouse.Id,
                FromLocationId: w.A.Id, ToLocationId: w.A.Id, FromStockStatusId: w.States[StockStatus.Available].Id, ToStockStatusId: w.States[toState].Id,
                TransactionType: "StatusChange"),
        ]));

    private static async Task<decimal> AllocatableAsync(World w, decimal qty)
    {
        var order = await w.Orders.CreateAsync(new CreateSalesOrderRequest(w.Customer.Id, w.Warehouse.Id, null, null, null, null, null, null, null, null, null, null, null,
            [new CreateSalesOrderLineRequest(w.Item.Id, qty, w.Uom.Id, null, null, null, null)]));
        await w.Orders.ConfirmAsync(order.Id);
        return (await w.Allocation.PreviewAllocationAsync(order.Id)).Sum(p => p.EligibleQuantity);
    }

    [Theory]
    [InlineData(StockStatus.Quarantined)]
    [InlineData(StockStatus.Reserved)]
    [InlineData(StockStatus.Damaged)]
    [InlineData(StockStatus.Sample)]
    [InlineData(StockStatus.Returned)]
    public async Task Stock_moved_to_a_state_leaves_available_and_is_never_allocated(string state)
    {
        var w = await SeedAsync();

        await MoveAsync(w, state, 20);

        var rows = await w.Db.StockBalances.Include(s => s.StockStatus).Where(s => s.Quantity > 0).ToListAsync();
        Assert.Equal(30, rows.Single(r => r.StockStatus!.Code == StockStatus.Available).Quantity);
        Assert.Equal(20, rows.Single(r => r.StockStatus!.Code == state).Quantity);
        Assert.Equal(50, rows.Sum(r => r.Quantity)); // nothing created or lost
        Assert.Equal(30, await w.Posting.GetAvailableStockAsync(w.Warehouse.Id, w.A.Id, w.Item.Id));
        // The ledger holds the change: out of Available, into the state, same batch.
        var ledger = await w.Db.StockLedgers.ToListAsync();
        Assert.Equal(2, ledger.Count);
        Assert.Equal(0, ledger.Sum(l => l.QuantityDelta));
        Assert.All(ledger, l => Assert.Equal(w.Batch.Id, l.BatchId));
        // An order for 50 finds only the 30 available.
        Assert.Equal(30, await AllocatableAsync(w, 50));
    }

    [Fact]
    public async Task Available_stock_is_allocatable_and_an_allocation_reserves_it()
    {
        var w = await SeedAsync();
        Assert.Equal(50, await w.Posting.GetAvailableStockAsync(w.Warehouse.Id, w.A.Id, w.Item.Id));

        var order = await w.Orders.CreateAsync(new CreateSalesOrderRequest(w.Customer.Id, w.Warehouse.Id, null, null, null, null, null, null, null, null, null, null, null,
            [new CreateSalesOrderLineRequest(w.Item.Id, 15, w.Uom.Id, null, null, null, null)]));
        await w.Orders.ConfirmAsync(order.Id);
        await w.Allocation.AllocateOrderAsync(new AllocateSalesOrderRequest(order.Id, null));

        // Reserved for the order: still on hand, no longer free for another order.
        var row = await w.Db.StockBalances.SingleAsync();
        Assert.Equal((50m, 15m, 35m), (row.Quantity, row.AllocatedQuantity, row.AvailableQuantity));
        Assert.Equal(35, await AllocatableAsync(w, 100));
    }

    [Fact]
    public async Task Moving_more_than_is_available_into_a_state_is_refused()
    {
        var w = await SeedAsync();
        await Assert.ThrowsAsync<PerfumexWms.Application.Exceptions.AppException>(() => MoveAsync(w, StockStatus.Damaged, 60));
        Assert.Equal(50, (await w.Db.StockBalances.SingleAsync()).Quantity);
    }
}
