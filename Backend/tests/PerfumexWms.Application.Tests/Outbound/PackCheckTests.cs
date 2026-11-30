using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Outbound;

/// <summary>tasks20 T186, T187 (F43): at the pack station a wrong item, size or version, or more than ordered, is refused.</summary>
public sealed class PackCheckTests
{
    private sealed record World(TestDbContext Db, PackingKittingService Packing, Guid PackageId);

    private static async Task<World> SeedAsync()
    {
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(x => x.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning)).Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var pcs = new Uom("PCS", "Piece");
        var wh = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var edp100 = new Item("EDP-100", "Oud EDP 100 ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), pcs.Id, Guid.NewGuid(), barcode: "6290000000017");
        var edp50 = new Item("EDP-50", "Oud EDP 50 ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), pcs.Id, Guid.NewGuid(), barcode: "6290000000024");
        var order = new SalesOrder("SO-1", Guid.NewGuid(), wh.Id, DateTimeOffset.UtcNow);
        order.AddLine(edp100.Id, 2, pcs.Id);
        var packingOrder = new PackingOrder("PK-1", order.Id, wh.Id);
        var package = packingOrder.AddPackage("PKG-1");
        db.AddRange(pcs, wh, edp100, edp50, order, packingOrder);
        await db.SaveChangesAsync();
        var posting = new StockPostingService(db, new SystemCurrentUser(), new UomConversionService(db));
        return new World(db, new PackingKittingService(db, posting), package.Id);
    }

    [Fact]
    public async Task The_ordered_item_is_packed()
    {
        var w = await SeedAsync();
        var pkg = await w.Packing.PackItemAsync(new PackItemScanRequest(w.PackageId, "6290000000017", 2));
        Assert.Equal(2, pkg.Contents.Sum(c => c.Quantity));
    }

    [Fact]
    public async Task A_different_size_is_refused()
    {
        var w = await SeedAsync();
        var error = await Assert.ThrowsAsync<AppException>(() => w.Packing.PackItemAsync(new PackItemScanRequest(w.PackageId, "6290000000024", 1)));
        Assert.Equal("pack_wrong_item", error.Code);
    }

    [Fact]
    public async Task More_than_ordered_is_refused()
    {
        var w = await SeedAsync();
        await w.Packing.PackItemAsync(new PackItemScanRequest(w.PackageId, "EDP-100", 2));
        var error = await Assert.ThrowsAsync<AppException>(() => w.Packing.PackItemAsync(new PackItemScanRequest(w.PackageId, "EDP-100", 1)));
        Assert.Equal("pack_over_quantity", error.Code);
    }
}
