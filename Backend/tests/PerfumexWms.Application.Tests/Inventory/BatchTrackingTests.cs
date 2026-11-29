using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Inventory;

/// <summary>tasks20 T128 (F26): every stock movement of a batch-tracked item names its batch, for every transaction type.</summary>
public sealed class BatchTrackingTests
{
    private sealed record World(TestDbContext Db, StockPostingService Posting, Warehouse Warehouse, Location A, Location B, Item Tracked, Item Plain,
        Batch Batch, Batch OtherItemsBatch, Uom Uom, StockStatus Available, StockStatus Quarantine);

    private static async Task<World> SeedAsync()
    {
        // The posting service opens a transaction; the in-memory store ignores it (rollback is not what this test checks).
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(x => x.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var uom = new Uom("PCS", "Piece");
        var batchExpiry = new TrackingMethod("BATCH_EXPIRY", "Batch + Expiry");
        var normal = new TrackingMethod("NORMAL", "Standard");
        var available = new StockStatus(StockStatus.Available, "Available", "متاح", isAvailable: true);
        var quarantine = new StockStatus(StockStatus.Quarantined, "Quarantined", "حجر", isAvailable: false);
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var a = new Location(warehouse.Id, "A-01-01", "A", "Ambient");
        var b = new Location(warehouse.Id, "A-01-02", "B", "Ambient");
        var tracked = new Item("PF-1", "Amber Night", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, batchExpiry.Id);
        var plain = new Item("PKG-1", "Gift box", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, normal.Id);
        var other = new Item("PF-2", "Rose Dawn", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, batchExpiry.Id);
        var batch = new Batch("B-1", tracked.Id, expiryDate: DateTime.UtcNow.AddYears(2), qcStatus: "Released");
        var otherBatch = new Batch("B-OTHER", other.Id, expiryDate: DateTime.UtcNow.AddYears(2), qcStatus: "Released");
        db.AddRange(uom, batchExpiry, normal, available, quarantine, warehouse, a, b, tracked, plain, other, batch, otherBatch);
        await db.SaveChangesAsync();
        var posting = new StockPostingService(db, new SystemCurrentUser(), new UomConversionService(db));
        return new World(db, posting, warehouse, a, b, tracked, plain, batch, otherBatch, uom, available, quarantine);
    }

    private static PostStockRequest Post(World w, string type, Item item, Guid? batchId, decimal qty,
        Location? from = null, Location? to = null, StockStatus? fromStatus = null, StockStatus? toStatus = null) =>
        new(TransactionNumber: $"T-{Guid.NewGuid():N}"[..12], TransactionType: type, Reason: "test", Items:
        [
            new PostStockItemRequest(item.Id, qty, w.Uom.Id, BatchId: batchId,
                FromWarehouseId: from is null ? null : w.Warehouse.Id, ToWarehouseId: to is null ? null : w.Warehouse.Id,
                FromLocationId: from?.Id, ToLocationId: to?.Id,
                FromStockStatusId: (fromStatus ?? w.Available).Id, ToStockStatusId: (toStatus ?? w.Available).Id, TransactionType: type),
        ]);

    public static TheoryData<string> Types => new() { "Receipt", "Issue", "Transfer", "Relocation", "Adjustment", "StatusChange" };

    private static PostStockRequest Movement(World w, string type, Guid? batchId) => type switch
    {
        "Receipt" => Post(w, type, w.Tracked, batchId, 30, to: w.A),
        "Issue" => Post(w, type, w.Tracked, batchId, 5, from: w.A),
        "Adjustment" => Post(w, type, w.Tracked, batchId, 2, from: w.A),
        "StatusChange" => Post(w, type, w.Tracked, batchId, 3, from: w.A, to: w.A, toStatus: w.Quarantine),
        _ => Post(w, type, w.Tracked, batchId, 4, from: w.A, to: w.B),
    };

    [Theory]
    [MemberData(nameof(Types))]
    public async Task A_movement_without_a_batch_is_refused(string type)
    {
        var w = await SeedAsync();
        await w.Posting.PostTransactionAsync(Movement(w, "Receipt", w.Batch.Id)); // stock to move
        var before = await w.Db.StockLedgers.CountAsync();

        var error = await Assert.ThrowsAsync<AppException>(() => w.Posting.PostTransactionAsync(Movement(w, type, null)));

        Assert.Equal("batch_required", error.Code);
        Assert.Equal(before, await w.Db.StockLedgers.CountAsync());
    }

    [Theory]
    [MemberData(nameof(Types))]
    public async Task A_batch_of_another_item_is_refused(string type)
    {
        var w = await SeedAsync();
        await w.Posting.PostTransactionAsync(Movement(w, "Receipt", w.Batch.Id));
        var error = await Assert.ThrowsAsync<AppException>(() => w.Posting.PostTransactionAsync(Movement(w, type, w.OtherItemsBatch.Id)));
        Assert.Equal("batch_wrong_item", error.Code);
    }

    [Fact]
    public async Task Every_ledger_row_of_every_movement_names_the_batch()
    {
        var w = await SeedAsync();
        foreach (var type in new[] { "Receipt", "Issue", "Transfer", "Relocation", "Adjustment", "StatusChange" })
            await w.Posting.PostTransactionAsync(Movement(w, type, w.Batch.Id));

        var rows = await w.Db.StockLedgers.Where(l => l.ItemId == w.Tracked.Id).ToListAsync();
        Assert.True(rows.Count >= 6);
        Assert.All(rows, r => Assert.Equal(w.Batch.Id, r.BatchId));
        Assert.All(await w.Db.StockBalances.Where(s => s.ItemId == w.Tracked.Id).ToListAsync(), s => Assert.Equal(w.Batch.Id, s.BatchId));
    }

    [Fact]
    public async Task An_item_not_tracked_by_batch_moves_without_one()
    {
        var w = await SeedAsync();
        await w.Posting.PostTransactionAsync(Post(w, "Receipt", w.Plain, null, 10, to: w.A));
        Assert.Equal(10, (await w.Db.StockBalances.SingleAsync(s => s.ItemId == w.Plain.Id)).Quantity);
    }
}
