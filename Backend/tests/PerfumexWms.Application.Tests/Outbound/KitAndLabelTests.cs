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

/// <summary>tasks20 T148 (kit consumption and disassembly keep component batches) and T143 (the SSCC label in ZPL).</summary>
public sealed class KitAndLabelTests
{
    private static TestDbContext NewDb() => new(new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString())
        .ConfigureWarnings(x => x.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning)).Options, new SystemCurrentUser());

    [Fact]
    public async Task A_kit_consumes_its_component_batch_and_disassembly_returns_the_same_batch()
    {
        var db = NewDb();
        var pcs = new Uom("PCS", "Piece");
        var batchTracking = new TrackingMethod("BATCH_EXPIRY", "Batch + Expiry");
        var available = new StockStatus(StockStatus.Available, "Available", "متاح", isAvailable: true);
        var wh = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var bin = new Location(wh.Id, "K-01", "Kitting", "Ambient");
        var kitBin = new Location(wh.Id, "K-02", "Kits", "Ambient");
        var bottle = new Item("EDP-50", "EDP 50 ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), pcs.Id, batchTracking.Id);
        var normal = new TrackingMethod("NORMAL", "Normal");
        var giftSet = new Item("GIFT-1", "Gift set", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), pcs.Id, normal.Id);
        var batch = new Batch("B-77", bottle.Id, expiryDate: DateTime.UtcNow.AddYears(2), qcStatus: "Released");
        var template = new KittingTemplate("KIT-1", "Gift set", giftSet.Id, pcs.Id);
        template.AddComponent(bottle.Id, 2, pcs.Id);
        db.AddRange(pcs, batchTracking, normal, available, wh, bin, kitBin, bottle, giftSet, batch, template);
        db.StockBalances.Add(new StockBalance(wh.Id, bin.Id, bottle.Id, available.Id, pcs.Id, 10, batchId: batch.Id));
        await db.SaveChangesAsync();
        var posting = new StockPostingService(db, new SystemCurrentUser(), new UomConversionService(db));
        var kitting = new PackingKittingService(db, posting);

        await kitting.ExecuteKittingAsync(new ExecuteKittingSessionRequest(template.Id, wh.Id, bin.Id, kitBin.Id, 3));
        Assert.Equal(4, db.StockBalances.Where(b => b.ItemId == bottle.Id).Sum(b => b.Quantity)); // 10 - 3 kits x 2

        await kitting.DisassembleKitAsync(new DisassembleKitRequest(template.Id, wh.Id, kitBin.Id, bin.Id, 1, "damaged sleeve"));
        Assert.Equal(6, db.StockBalances.Where(b => b.ItemId == bottle.Id && b.BatchId == batch.Id).Sum(b => b.Quantity));
        Assert.Equal(2, db.StockBalances.Where(b => b.ItemId == giftSet.Id).Sum(b => b.Quantity));
    }

    [Fact]
    public async Task The_label_carries_a_valid_sscc_and_the_flammable_warning_only_when_an_item_is_flammable()
    {
        var db = NewDb();
        var pcs = new Uom("PCS", "Piece");
        var wh = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var customer = new Customer("C-1", "Deira Scents");
        var oud = new Item("EDP-100", "Oud EDP", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), pcs.Id, Guid.NewGuid());
        var order = new SalesOrder("SO-1", customer.Id, wh.Id, DateTimeOffset.UtcNow);
        order.AddLine(oud.Id, 1, pcs.Id);
        var packing = new PackingOrder("PK-1", order.Id, wh.Id);
        db.AddRange(pcs, wh, customer, oud, order, packing);
        await db.SaveChangesAsync();
        var service = new PackingKittingService(db, new StockPostingService(db, new SystemCurrentUser(), new UomConversionService(db)));
        var package = await service.CreatePackageAsync(new CreatePackageRequest(packing.Id, null, 1));

        var plain = await service.GetShippingLabelAsync(package.Id);
        Assert.Equal(18, plain.Sscc.Length);
        Assert.Equal(PerfumexWms.Domain.Outbound.Sscc.CheckDigit(plain.Sscc[..17]), plain.Sscc[17]);
        Assert.StartsWith("^XA", plain.Zpl);
        Assert.EndsWith("^XZ", plain.Zpl);
        Assert.Contains($">;>800{plain.Sscc}", plain.Zpl);
        Assert.False(plain.Hazardous);
        Assert.DoesNotContain("UN1266", plain.Zpl);

        oud.SetStorageFlags(false, true, null);
        await db.SaveChangesAsync();
        var hazardous = await service.GetShippingLabelAsync(package.Id);
        Assert.True(hazardous.Hazardous);
        Assert.Contains("UN1266", hazardous.Zpl);
    }
}
