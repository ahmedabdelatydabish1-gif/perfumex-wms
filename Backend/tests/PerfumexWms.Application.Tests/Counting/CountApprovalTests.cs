using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Counting;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Counting;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Counting;

/// <summary>tasks20 T131 (F30): blind and cycle counts; a difference becomes an adjustment another person approves before it is posted.</summary>
public sealed class CountApprovalTests
{
    private static readonly Guid Counter = Guid.NewGuid();
    private static readonly Guid Supervisor = Guid.NewGuid();

    private sealed record World(TestDbContext Db, CountingService Counting, Warehouse Warehouse, Location A, Location B, Item Item, Batch Batch, Uom Box);

    private static async Task<World> SeedAsync()
    {
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(x => x.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var box = new Uom("BOX", "Box"); // a unit added first: v1 posted adjustments in the first unit of the table
        var pcs = new Uom("PCS", "Piece");
        var tracking = new TrackingMethod("BATCH_EXPIRY", "Batch + Expiry");
        var available = new StockStatus(StockStatus.Available, "Available", "متاح", isAvailable: true);
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var a = new Location(warehouse.Id, "A-01-01", "A", "Ambient");
        var b = new Location(warehouse.Id, "A-01-02", "B", "Ambient");
        var item = new Item("PF-1", "Amber Night", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), pcs.Id, tracking.Id);
        var batch = new Batch("B-1", item.Id, expiryDate: DateTime.UtcNow.AddYears(2), qcStatus: "Released");
        db.AddRange(box, pcs, tracking, available, warehouse, a, b, item, batch);
        db.StockBalances.Add(new StockBalance(warehouse.Id, a.Id, item.Id, available.Id, pcs.Id, 100, batchId: batch.Id));
        db.StockBalances.Add(new StockBalance(warehouse.Id, b.Id, item.Id, available.Id, pcs.Id, 40, batchId: batch.Id));
        await db.SaveChangesAsync();
        var posting = new StockPostingService(db, new SystemCurrentUser(), new UomConversionService(db));
        return new World(db, new CountingService(db, posting), warehouse, a, b, item, batch, box);
    }

    private static async Task<CycleCount> StartAsync(World w, bool blind = true) =>
        await w.Counting.CreateCycleCountAsync(new CreateCycleCountRequest(w.Warehouse.Id, CycleCountScopeType.Manual, blind, 5m, [w.A.Id, w.B.Id]));

    [Fact]
    public async Task A_blind_sheet_hides_the_system_quantity_from_the_counter()
    {
        var w = await SeedAsync();
        var count = await StartAsync(w);
        var sheet = await w.Counting.GetSheetAsync(count.Id, mayReview: true);
        Assert.All(sheet.Lines, l => Assert.Null(l.SystemQuantity));

        var open = await w.Counting.GetSheetAsync((await StartAsync(w, blind: false)).Id, mayReview: false);
        Assert.Equal([100m, 40m], open.Lines.Select(l => l.SystemQuantity!.Value).ToList());
    }

    [Fact]
    public async Task A_difference_over_the_threshold_asks_for_a_recount_and_the_recount_is_final()
    {
        var w = await SeedAsync();
        var count = await StartAsync(w);
        var lineA = count.Lines.Single(l => l.LocationId == w.A.Id);

        var first = await w.Counting.RecordCountAsync(new RecordCountRequest(lineA.Id, 80, Counter)); // 20% short
        Assert.Equal(CountLineStatus.RecountRequested, first.Status);
        var second = await w.Counting.RecordCountAsync(new RecordCountRequest(lineA.Id, 92, Counter));
        Assert.Equal((CountLineStatus.Accepted, -8m), (second.Status, second.Variance!.Value));
    }

    [Fact]
    public async Task Submitting_makes_one_adjustment_that_changes_nothing_until_another_person_approves_and_posts_it()
    {
        var w = await SeedAsync();
        var count = await StartAsync(w);
        var lineA = count.Lines.Single(l => l.LocationId == w.A.Id);
        var lineB = count.Lines.Single(l => l.LocationId == w.B.Id);
        await w.Counting.RecordCountAsync(new RecordCountRequest(lineA.Id, 98, Counter)); // 2%: within 5%, accepted
        await w.Counting.RecordCountAsync(new RecordCountRequest(lineB.Id, 40, Counter));

        var reviewed = await w.Counting.SubmitAsync(count.Id, Counter);

        Assert.Equal("ReviewPending", reviewed.Status);
        Assert.Equal(-2, reviewed.Lines.Single(l => l.LocationCode == "A-01-01").Variance); // the reviewer sees it now
        var adjustment = await w.Db.Set<StockAdjustment>().Include(a => a.Lines).SingleAsync();
        Assert.Equal((StockAdjustmentStatus.PendingApproval, count.Id, -2m), (adjustment.Status, adjustment.CycleCountId!.Value, adjustment.Lines.Single().QuantityDelta));
        Assert.Equal(100, (await w.Db.StockBalances.SingleAsync(s => s.LocationId == w.A.Id)).Quantity); // nothing posted yet

        var self = await Assert.ThrowsAsync<AppException>(() => w.Counting.ApproveStockAdjustmentAsync(adjustment.Id, Counter));
        Assert.Equal("self_approval", self.Code);

        await w.Counting.ApproveStockAdjustmentAsync(adjustment.Id, Supervisor);
        await w.Counting.PostStockAdjustmentToLedgerAsync(adjustment.Id);

        Assert.Equal(98, (await w.Db.StockBalances.SingleAsync(s => s.LocationId == w.A.Id)).Quantity);
        var ledger = await w.Db.StockLedgers.SingleAsync();
        Assert.Equal((-2m, w.Batch.Id), (ledger.QuantityDelta, ledger.BatchId!.Value));
        Assert.Equal(CycleCountStatus.Completed, (await w.Db.Set<CycleCount>().SingleAsync(c => c.Id == count.Id)).Status);
    }

    [Fact]
    public async Task A_count_with_uncounted_lines_cannot_be_submitted()
    {
        var w = await SeedAsync();
        var count = await StartAsync(w);
        await w.Counting.RecordCountAsync(new RecordCountRequest(count.Lines.First().Id, 100, Counter));
        var error = await Assert.ThrowsAsync<AppException>(() => w.Counting.SubmitAsync(count.Id, Counter));
        Assert.Equal("count_incomplete", error.Code);
    }

    [Fact]
    public async Task A_rejection_needs_a_reason_and_sends_the_differences_back_for_a_recount()
    {
        var w = await SeedAsync();
        var count = await StartAsync(w);
        foreach (var line in count.Lines)
            await w.Counting.RecordCountAsync(new RecordCountRequest(line.Id, line.LocationId == w.A.Id ? 99 : 40, Counter));
        await w.Counting.SubmitAsync(count.Id, Counter);
        var adjustment = await w.Db.Set<StockAdjustment>().SingleAsync();

        await Assert.ThrowsAsync<AppException>(() => w.Counting.RejectStockAdjustmentAsync(adjustment.Id, Supervisor, ""));
        await w.Counting.RejectStockAdjustmentAsync(adjustment.Id, Supervisor, "Count A-01-01 again, the pallet was half hidden");

        var sheet = await w.Counting.GetSheetAsync(count.Id, mayReview: false);
        Assert.Equal("InProgress", sheet.Status);
        Assert.Equal("RecountRequested", sheet.Lines.Single(l => l.LocationCode == "A-01-01").Status);
        Assert.Equal("Accepted", sheet.Lines.Single(l => l.LocationCode == "A-01-02").Status);
        Assert.Equal(StockAdjustmentStatus.Rejected, (await w.Db.Set<StockAdjustment>().SingleAsync()).Status);
    }
}
