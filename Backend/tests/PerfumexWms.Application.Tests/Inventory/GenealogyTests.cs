using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Production;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Inventory;

/// <summary>
/// tasks20 T129 (F28): production issue and receipt move stock through the ledger, and the genealogy links the raw lot, the
/// finished batch and the customers.
/// </summary>
public sealed class GenealogyTests
{
    private sealed record World(TestDbContext Db, ProductionWarehouseService Production, BatchGenealogyService Genealogy, Warehouse Warehouse,
        Location Raw, Location Qc, Item Oil, Item Perfume, Batch OilLot, Uom Uom, Customer Customer);

    private static async Task<World> SeedAsync()
    {
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(x => x.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var uom = new Uom("ML", "Millilitre");
        var batchExpiry = new TrackingMethod("BATCH_EXPIRY", "Batch + Expiry");
        var available = new StockStatus(StockStatus.Available, "Available", "متاح", isAvailable: true);
        var quarantine = new StockStatus(StockStatus.UnderInspection, "Under inspection", "تحت الفحص", isAvailable: false);
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var raw = new Location(warehouse.Id, "T-01-01", "Tank", "Ambient");
        var qc = new Location(warehouse.Id, "Q-01-01", "QC", "Ambient");
        var oil = new Item("OIL-OUD-001", "Oud oil", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, batchExpiry.Id);
        var perfume = new Item("PF-OUD-100", "Oud Royal 100 ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, batchExpiry.Id);
        var lot = new Batch("OUD-RAW-77", oil.Id, expiryDate: DateTime.UtcNow.AddYears(3), qcStatus: "Released");
        var customer = new Customer("CUS-1", "Al Noor Trading");
        db.AddRange(uom, batchExpiry, available, quarantine, warehouse, raw, qc, oil, perfume, lot, customer);
        db.StockBalances.Add(new StockBalance(warehouse.Id, raw.Id, oil.Id, available.Id, uom.Id, 5000, batchId: lot.Id));
        await db.SaveChangesAsync();
        var posting = new StockPostingService(db, new SystemCurrentUser(), new UomConversionService(db));
        return new World(db, new ProductionWarehouseService(db, posting, new SystemCurrentUser()), new BatchGenealogyService(db), warehouse, raw, qc, oil, perfume, lot, uom, customer);
    }

    [Fact]
    public async Task Issue_and_receipt_move_stock_and_the_genealogy_links_raw_lot_finished_batch_and_customer()
    {
        var w = await SeedAsync();
        await w.Production.CreateIssueAsync(new CreateProductionIssueRequest(w.Warehouse.Id, "MO-2026-031",
            [new ProductionIssueLineDto(w.Oil.Id, w.OilLot.Id, w.Raw.Id, 1200)]));
        await w.Production.CreateReceiptAsync(new CreateProductionReceiptRequest(w.Warehouse.Id, "MO-2026-031",
            [new ProductionReceiptLineDto(w.Perfume.Id, "oud-2611-a", 240, DateTime.UtcNow.AddYears(3), w.Qc.Id)]));

        // Stock moved through the ledger: 1,200 out of the raw lot, 240 finished into quarantine at QC.
        Assert.Equal(3800, (await w.Db.StockBalances.SingleAsync(s => s.BatchId == w.OilLot.Id)).Quantity);
        var finished = await w.Db.Batches.SingleAsync(b => b.ItemId == w.Perfume.Id);
        Assert.Equal("OUD-2611-A", finished.Number);
        var finishedStock = await w.Db.StockBalances.Include(s => s.StockStatus).SingleAsync(s => s.BatchId == finished.Id);
        Assert.Equal((240m, StockStatus.UnderInspection, w.Qc.Id), (finishedStock.Quantity, finishedStock.StockStatus!.Code, finishedStock.LocationId));
        Assert.Equal(2, await w.Db.StockLedgers.CountAsync());

        // A customer order holding the finished batch.
        var order = new SalesOrder("SO-1", w.Customer.Id, w.Warehouse.Id, DateTimeOffset.UtcNow);
        var line = order.AddLine(w.Perfume.Id, 24, w.Uom.Id);
        w.Db.SalesOrders.Add(order);
        w.Db.Allocations.Add(new Allocation(order.Id, line.Id, w.Warehouse.Id, w.Qc.Id, w.Perfume.Id, 24, AllocationStrategy.FEFO, batchId: finished.Id));
        await w.Db.SaveChangesAsync();

        var fromRaw = await w.Genealogy.GetAsync(w.OilLot.Id);
        Assert.Equal(["MO-2026-031"], fromRaw.ProductionOrders);
        var made = Assert.Single(fromRaw.FinishedBatches);
        Assert.Equal(("OUD-2611-A", 240m), (made.Batch.Number, made.Quantity));
        var customer = Assert.Single(fromRaw.Customers);
        Assert.Equal(("Al Noor Trading", "SO-1", "OUD-2611-A", 24m), (customer.CustomerName, customer.OrderNumber, customer.BatchNumber, customer.Quantity));

        var fromFinished = await w.Genealogy.GetAsync(finished.Id);
        var rawLot = Assert.Single(fromFinished.RawLots);
        Assert.Equal(("OUD-RAW-77", 1200m), (rawLot.Batch.Number, rawLot.Quantity));
        Assert.Equal("SO-1", Assert.Single(fromFinished.Customers).OrderNumber);
    }

    [Fact]
    public async Task An_issue_beyond_the_stock_is_refused_and_leaves_no_document()
    {
        var w = await SeedAsync();
        await Assert.ThrowsAsync<AppException>(() => w.Production.CreateIssueAsync(new CreateProductionIssueRequest(w.Warehouse.Id, "MO-9",
            [new ProductionIssueLineDto(w.Oil.Id, w.OilLot.Id, w.Raw.Id, 9000)])));
        Assert.Empty(w.Db.Set<PerfumexWms.Domain.Production.ProductionIssue>());
        Assert.Equal(5000, (await w.Db.StockBalances.SingleAsync()).Quantity);
    }

    [Fact]
    public async Task A_batch_with_no_production_has_an_empty_genealogy()
    {
        var w = await SeedAsync();
        var result = await w.Genealogy.GetAsync(w.OilLot.Id);
        Assert.Empty(result.ProductionOrders);
        Assert.Empty(result.FinishedBatches);
        Assert.Empty(result.RawLots);
        Assert.Empty(result.Customers);
    }
}
