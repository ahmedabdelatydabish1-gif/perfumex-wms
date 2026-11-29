using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Outbound;

/// <summary>tasks20 T126, T127 through the allocation service: the customer's shelf-life minimum, single batch, and the exact row reserved.</summary>
public sealed class AllocationRuleTests
{
    private sealed record World(TestDbContext Db, Customer Customer, Warehouse Warehouse, Item Item, Uom Uom, StockBalance Soon, StockBalance Long, StockBalance QuarantinedLong);

    private static async Task<World> SeedAsync(int customerMinDays)
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var today = DateTime.UtcNow.Date;
        var uom = new Uom("PCS", "Piece");
        var available = new StockStatus("AVL", "Available", "متاح", isAvailable: true);
        var quarantine = new StockStatus(StockStatus.Quarantined, "Quarantined", "حجر", isAvailable: false);
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var customer = new Customer("CUS-1", "Al Noor Trading", minimumRemainingShelfLifeDays: customerMinDays);
        var item = new Item("PF-1", "Amber Night", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, Guid.NewGuid());
        item.SetListPrice(100m);
        var soon = new Batch("B-SOON", item.Id, expiryDate: today.AddDays(100), receivingDate: today.AddDays(-60), qcStatus: "Released");
        var longLife = new Batch("B-LONG", item.Id, expiryDate: today.AddDays(700), receivingDate: today.AddDays(-10), qcStatus: "Released");
        var a = new Location(warehouse.Id, "A-01-01", "A", "Ambient");
        var b = new Location(warehouse.Id, "A-01-02", "B", "Ambient");
        db.AddRange(uom, available, quarantine, warehouse, customer, item, soon, longLife, a, b);
        var soonRow = new StockBalance(warehouse.Id, a.Id, item.Id, available.Id, uom.Id, 40, batchId: soon.Id);
        var longRow = new StockBalance(warehouse.Id, b.Id, item.Id, available.Id, uom.Id, 40, batchId: longLife.Id);
        // Same location and batch, but quarantined: never allocated (v1 could reserve this row when posting).
        var quarantinedRow = new StockBalance(warehouse.Id, b.Id, item.Id, quarantine.Id, uom.Id, 500, batchId: longLife.Id);
        db.StockBalances.AddRange(quarantinedRow, soonRow, longRow);
        await db.SaveChangesAsync();
        return new World(db, customer, warehouse, item, uom, soonRow, longRow, quarantinedRow);
    }

    private static async Task<Guid> OrderAsync(World w, decimal qty, string batchRequirement = "Any")
    {
        var service = new SalesOrderService(w.Db);
        var order = await service.CreateAsync(new CreateSalesOrderRequest(w.Customer.Id, w.Warehouse.Id, null, null, null, null, batchRequirement, null, null, null, null, null, null,
            [new CreateSalesOrderLineRequest(w.Item.Id, qty, w.Uom.Id, null, null, null, null)]));
        await service.ConfirmAsync(order.Id);
        return order.Id;
    }

    [Fact]
    public async Task The_customers_minimum_shelf_life_keeps_short_dated_stock_out()
    {
        var w = await SeedAsync(customerMinDays: 180); // B-SOON has 100 days left
        var preview = await new AllocationService(w.Db).PreviewAllocationAsync(await OrderAsync(w, 30));
        Assert.Equal("B-LONG", Assert.Single(preview).BatchNumber);
    }

    [Fact]
    public async Task Without_a_minimum_fefo_takes_the_short_dated_batch_first()
    {
        var w = await SeedAsync(customerMinDays: 0);
        var preview = await new AllocationService(w.Db).PreviewAllocationAsync(await OrderAsync(w, 50));
        Assert.Equal([("B-SOON", 40m), ("B-LONG", 10m)], preview.Select(p => (p.BatchNumber!, p.EligibleQuantity)).ToList());
    }

    [Fact]
    public async Task Single_batch_only_takes_the_long_batch_whole_and_reserves_exactly_that_row()
    {
        var w = await SeedAsync(customerMinDays: 0);
        var orderId = await OrderAsync(w, 35, AllocationPlanner.SingleBatchOnly);

        var allocations = await new AllocationService(w.Db).AllocateOrderAsync(new AllocateSalesOrderRequest(orderId, null));

        var allocation = Assert.Single(allocations);
        Assert.Equal(("B-LONG", 35m), (allocation.BatchNumber!, allocation.AllocatedQuantity));
        var rows = await w.Db.StockBalances.AsNoTracking().ToDictionaryAsync(s => s.Id);
        Assert.Equal(35, rows[w.Long.Id].AllocatedQuantity);
        Assert.Equal(0, rows[w.QuarantinedLong.Id].AllocatedQuantity);
        Assert.Equal(0, rows[w.Soon.Id].AllocatedQuantity);
    }

    [Fact]
    public async Task Single_batch_only_allocates_nothing_when_no_batch_covers_the_line_and_says_why()
    {
        var w = await SeedAsync(customerMinDays: 0);
        var preview = await new AllocationService(w.Db).PreviewAllocationAsync(await OrderAsync(w, 60, AllocationPlanner.SingleBatchOnly));
        var row = Assert.Single(preview);
        Assert.Equal(0, row.EligibleQuantity);
        Assert.Equal("no single batch holds the whole quantity", row.Note);
    }
}
