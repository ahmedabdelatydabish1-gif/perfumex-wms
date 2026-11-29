using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Production;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Inventory;

/// <summary>tasks20 T133 (F12): a received batch starts in quarantine; release is a person's decision with name and reason.</summary>
public sealed class QualityDecisionTests
{
    private sealed record World(TestDbContext Db, BatchQualityService Quality, Batch Batch);

    private static async Task<World> SeedAsync()
    {
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(x => x.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var uom = new Uom("PCS", "Piece");
        var tracking = new TrackingMethod("BATCH_EXPIRY", "Batch + Expiry");
        var states = new[] { StockStatus.Available, StockStatus.UnderInspection, StockStatus.Rejected }
            .Select(c => new StockStatus(c, c, null, isAvailable: c == StockStatus.Available)).ToList();
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var qc = new Location(warehouse.Id, "Q-01-01", "QC", "Ambient");
        var perfume = new Item("PF-OUD-100", "Oud Royal 100 ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, tracking.Id);
        db.AddRange(uom, tracking, warehouse, qc, perfume);
        db.AddRange(states);
        await db.SaveChangesAsync();
        var posting = new StockPostingService(db, new SystemCurrentUser(), new UomConversionService(db));
        await new ProductionWarehouseService(db, posting, new SystemCurrentUser()).CreateReceiptAsync(new CreateProductionReceiptRequest(warehouse.Id, "MO-1",
            [new ProductionReceiptLineDto(perfume.Id, "FG-1", 240, DateTime.UtcNow.AddYears(3), qc.Id)]));
        var batch = await db.Batches.SingleAsync();
        return new World(db, new BatchQualityService(db, posting, new FixedCurrentUser("qa.manager")), batch);
    }

    private static async Task<(string Status, decimal Quantity)> StockAsync(World w) =>
        (await w.Db.StockBalances.Include(s => s.StockStatus).Where(s => s.Quantity > 0).Select(s => new { s.StockStatus!.Code, s.Quantity }).ToListAsync())
        .Select(x => (x.Code, x.Quantity)).Single();

    [Fact]
    public async Task A_received_batch_starts_in_quarantine_and_a_person_releases_it_with_a_reason()
    {
        var w = await SeedAsync();
        Assert.Equal((StockStatus.UnderInspection, 240m), await StockAsync(w));
        Assert.Equal("Pending", w.Batch.QcStatus);

        var decision = await w.Quality.DecideAsync(w.Batch.Id, new BatchQualityDecisionRequest("Release", "Lab report LR-2611: all tests within spec"));

        Assert.Equal((StockStatus.Available, 240m), await StockAsync(w));
        Assert.Equal(("Passed", "qa.manager", "Lab report LR-2611: all tests within spec", 240m), (decision.QcStatus, decision.DecidedBy, decision.Reason, decision.QuantityMoved));
        var batch = await w.Db.Batches.SingleAsync();
        Assert.Equal(("qa.manager", "Passed"), (batch.QualityDecisionBy, batch.QcStatus));
        Assert.NotNull(batch.QualityDecisionAt);
        Assert.Equal(3, await w.Db.StockLedgers.CountAsync()); // receipt + the status change out and in
    }

    [Fact]
    public async Task A_rejection_moves_the_stock_to_rejected()
    {
        var w = await SeedAsync();
        await w.Quality.DecideAsync(w.Batch.Id, new BatchQualityDecisionRequest("Reject", "Colour out of specification"));
        Assert.Equal((StockStatus.Rejected, 240m), await StockAsync(w));
        Assert.Equal("Failed", (await w.Db.Batches.SingleAsync()).QcStatus);
    }

    [Theory]
    [InlineData("Release", "")]
    [InlineData("Release", "ok")]
    [InlineData("Approve all", "Lab report fine")]
    public async Task A_decision_without_a_reason_or_with_an_unknown_word_is_refused(string decision, string reason)
    {
        var w = await SeedAsync();
        await Assert.ThrowsAsync<AppException>(() => w.Quality.DecideAsync(w.Batch.Id, new BatchQualityDecisionRequest(decision, reason)));
        Assert.Equal((StockStatus.UnderInspection, 240m), await StockAsync(w));
    }

    [Fact]
    public async Task A_recalled_batch_cannot_be_released_and_a_decided_batch_cannot_be_decided_again()
    {
        var w = await SeedAsync();
        var batch = await w.Db.Batches.SingleAsync();
        batch.SetStatus("Recalled");
        await w.Db.SaveChangesAsync();
        var recalled = await Assert.ThrowsAsync<AppException>(() => w.Quality.DecideAsync(batch.Id, new BatchQualityDecisionRequest("Release", "Lab report fine")));
        Assert.Equal("batch_recalled", recalled.Code);

        await w.Quality.DecideAsync(batch.Id, new BatchQualityDecisionRequest("Reject", "Recalled by the supplier"));
        var again = await Assert.ThrowsAsync<AppException>(() => w.Quality.DecideAsync(batch.Id, new BatchQualityDecisionRequest("Reject", "Second time")));
        Assert.Equal("nothing_under_inspection", again.Code);
    }
}
