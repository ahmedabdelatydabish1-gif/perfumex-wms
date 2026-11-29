using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Production;
using PerfumexWms.Application.Returns;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Notifications;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Inventory;

/// <summary>tasks20 T130 (F29): trace the recalled batch and what was made from it, hold all of it, notify, report.</summary>
public sealed class RecallFlowTests
{
    private sealed record World(TestDbContext Db, RecallService Recalls, Batch RawLot, Batch Finished, StockStatus Available, Customer Customer);

    private static async Task<World> SeedAsync()
    {
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(x => x.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var uom = new Uom("ML", "Millilitre");
        var tracking = new TrackingMethod("BATCH_EXPIRY", "Batch + Expiry");
        var available = new StockStatus(StockStatus.Available, "Available", "متاح", isAvailable: true);
        var quarantine = new StockStatus(StockStatus.Quarantined, "Quarantined", "حجر", isAvailable: false);
        var underInspection = new StockStatus(StockStatus.UnderInspection, "Under inspection", "تحت الفحص", isAvailable: false);
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var tank = new Location(warehouse.Id, "T-01-01", "Tank", "Ambient");
        var qc = new Location(warehouse.Id, "Q-01-01", "QC", "Ambient");
        var shelf = new Location(warehouse.Id, "A-01-01", "Shelf", "Ambient");
        var oil = new Item("OIL-OUD-001", "Oud oil", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, tracking.Id);
        var perfume = new Item("PF-OUD-100", "Oud Royal 100 ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, tracking.Id);
        var lot = new Batch("OUD-RAW-77", oil.Id, expiryDate: DateTime.UtcNow.AddYears(3), qcStatus: "Released");
        var customer = new Customer("CUS-1", "Al Noor Trading", contactEmail: "orders@alnoor.example");
        db.AddRange(uom, tracking, available, quarantine, underInspection, warehouse, tank, qc, shelf, oil, perfume, lot, customer);
        db.StockBalances.Add(new StockBalance(warehouse.Id, tank.Id, oil.Id, available.Id, uom.Id, 5000, batchId: lot.Id));
        await db.SaveChangesAsync();

        var posting = new StockPostingService(db, new SystemCurrentUser(), new UomConversionService(db));
        var production = new ProductionWarehouseService(db, posting, new SystemCurrentUser());
        await production.CreateIssueAsync(new CreateProductionIssueRequest(warehouse.Id, "MO-1", [new ProductionIssueLineDto(oil.Id, lot.Id, tank.Id, 1200)]));
        await production.CreateReceiptAsync(new CreateProductionReceiptRequest(warehouse.Id, "MO-1", [new ProductionReceiptLineDto(perfume.Id, "FG-1", 240, DateTime.UtcNow.AddYears(3), qc.Id)]));
        var finished = await db.Batches.SingleAsync(b => b.Number == "FG-1");
        // Part of the finished batch was released earlier and is on a shelf, allocated to a customer.
        db.StockBalances.Add(new StockBalance(warehouse.Id, shelf.Id, perfume.Id, available.Id, uom.Id, 60, batchId: finished.Id));
        var order = new SalesOrder("SO-77", customer.Id, warehouse.Id, DateTimeOffset.UtcNow);
        var line = order.AddLine(perfume.Id, 24, uom.Id);
        db.SalesOrders.Add(order);
        db.Allocations.Add(new Allocation(order.Id, line.Id, warehouse.Id, shelf.Id, perfume.Id, 24, AllocationStrategy.FEFO, batchId: finished.Id));
        await db.SaveChangesAsync();

        var recalls = new RecallService(db, new BatchGenealogyService(db), posting, new NotificationService(db), new FixedCurrentUser("qa.manager"));
        return new World(db, recalls, lot, finished, available, customer);
    }

    [Fact]
    public async Task A_recall_of_a_raw_lot_reaches_the_finished_batch_its_stock_and_its_customer()
    {
        var w = await SeedAsync();

        var started = await w.Recalls.InitiateRecallAsync(new InitiateRecallRequest(Guid.Empty, "", "Allergen above IFRA limit", "Critical", w.RawLot.Id));

        // Affected: 3,800 of the raw lot + 240 finished in QC + 60 finished on the shelf.
        Assert.Equal(4100, started.TotalAffected);
        Assert.Equal(3, started.AffectedLocationsCount);
        var report = await w.Recalls.GetReportAsync(started.RecallId);
        Assert.Equal(["FG-1", "OUD-RAW-77"], report.Batches);
        var customer = Assert.Single(report.Customers);
        Assert.Equal(("CUS-1", "SO-77", "FG-1", 24m, "Simulated", "Pending"), (customer.CustomerCode, customer.OrderNumber, customer.BatchNumber, customer.Quantity, customer.Channel, customer.NotificationStatus));
        Assert.Equal("qa.manager", report.InitiatedBy);
        Assert.Equal(0, report.TotalHeld); // nothing held yet: the hold is the next step
    }

    [Fact]
    public async Task Quarantine_moves_every_unit_to_quarantine_through_the_ledger_and_marks_the_batches_recalled()
    {
        var w = await SeedAsync();
        var started = await w.Recalls.InitiateRecallAsync(new InitiateRecallRequest(Guid.Empty, "", "Allergen above IFRA limit", "Critical", w.RawLot.Id));
        var ledgerBefore = await w.Db.StockLedgers.CountAsync();

        await w.Recalls.BlockAndQuarantineAsync(started.RecallId);

        var balances = await w.Db.StockBalances.Include(s => s.StockStatus).Where(s => s.Quantity > 0).ToListAsync();
        Assert.All(balances, b => Assert.Equal(StockStatus.Quarantined, b.StockStatus!.Code));
        Assert.Equal(4100, balances.Sum(b => b.Quantity));
        Assert.True(await w.Db.StockLedgers.CountAsync() > ledgerBefore); // status changes went through the ledger
        Assert.All(await w.Db.Batches.ToListAsync(), b => Assert.Equal("Recalled", b.Status));
        // The customer's allocation of the recalled finished batch is released: nothing will be picked from it.
        var allocation = await w.Db.Allocations.SingleAsync();
        Assert.Equal(AllocationStatus.Cancelled, allocation.Status);
        Assert.All(balances, b => Assert.Equal(0, b.AllocatedQuantity));
        var report = await w.Recalls.GetReportAsync(started.RecallId);
        Assert.Equal(4100, report.TotalHeld);
        Assert.Equal("qa.manager", report.QuarantinedBy);
    }

    [Fact]
    public async Task Notify_writes_in_app_notifications_and_marks_customer_messages_as_simulated_then_close_needs_notes()
    {
        var w = await SeedAsync();
        var started = await w.Recalls.InitiateRecallAsync(new InitiateRecallRequest(Guid.Empty, "", "Allergen above IFRA limit", "Critical", w.RawLot.Id));
        await w.Recalls.BlockAndQuarantineAsync(started.RecallId);
        await w.Recalls.NotifyRecipientsAsync(started.RecallId);

        var report = await w.Recalls.GetReportAsync(started.RecallId);
        Assert.Equal("Notified", report.Status);
        Assert.Equal("Sent (simulated)", Assert.Single(report.Customers).NotificationStatus);
        Assert.NotNull(report.NotifiedAt);

        var noNotes = await Assert.ThrowsAsync<AppException>(() => w.Recalls.CloseRecallAsync(started.RecallId, " "));
        Assert.Equal("notes", Assert.Single(noNotes.Errors).Field);
        await w.Recalls.CloseRecallAsync(started.RecallId, "All stock held; customer confirmed return of 24 units.");
        Assert.Equal("Closed", (await w.Recalls.GetReportAsync(started.RecallId)).Status);
    }

    [Fact]
    public async Task Closing_before_the_stock_is_held_and_a_second_open_recall_are_refused()
    {
        var w = await SeedAsync();
        var started = await w.Recalls.InitiateRecallAsync(new InitiateRecallRequest(Guid.Empty, "", "Leak", "High", w.RawLot.Id));
        var early = await Assert.ThrowsAsync<AppException>(() => w.Recalls.CloseRecallAsync(started.RecallId, "closing too early"));
        Assert.Equal("recall_state", early.Code);
        var twice = await Assert.ThrowsAsync<AppException>(() => w.Recalls.InitiateRecallAsync(new InitiateRecallRequest(Guid.Empty, "", "Leak", "High", w.RawLot.Id)));
        Assert.Equal("recall_open", twice.Code);
    }
}
