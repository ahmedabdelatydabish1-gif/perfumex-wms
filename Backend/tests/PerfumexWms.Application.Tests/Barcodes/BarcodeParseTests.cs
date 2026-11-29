using FluentAssertions;
using PerfumexWms.Application.Barcodes;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Barcodes;
using PerfumexWms.Infrastructure.Identity;
using Xunit;

namespace PerfumexWms.Application.Tests.Barcodes;

/// <summary>tasks20 T112: a scan is read and its GTIN finds the item, whichever form (EAN-13 or GTIN-14) the item stores.</summary>
public sealed class BarcodeParseTests
{
    private static async Task<(BarcodeService Service, Item Item)> Setup()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var item = new Item("PF-OUD-100", "Oud Royal 100 ml", "عود رويال", null, Guid.NewGuid(), null, null, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), barcode: "6291041500244");
        db.Items.Add(item);
        await db.SaveChangesAsync();
        return (new BarcodeService(db), item);
    }

    [Fact]
    public async Task A_datamatrix_scan_gives_the_item_batch_and_expiry()
    {
        var (service, item) = await Setup();
        var result = await service.ParseAsync($"]d20106291041500244{Gs1Parser.GroupSeparator}1727063010LOT42");

        result.Scan.IsValid.Should().BeTrue();
        result.Scan.Batch.Should().Be("LOT42");
        result.Scan.Expiry.Should().Be(new DateOnly(2027, 6, 30));
        result.Item!.EntityId.Should().Be(item.Id);
        result.Item.Sku.Should().Be("PF-OUD-100");
    }

    [Fact]
    public async Task A_plain_sku_still_finds_the_item_and_an_unknown_gtin_finds_none()
    {
        var (service, item) = await Setup();
        (await service.ParseAsync("PF-OUD-100")).Item!.EntityId.Should().Be(item.Id);

        var unknown = await service.ParseAsync("(01)06291041500213(10)A");
        unknown.Scan.IsValid.Should().BeTrue();
        unknown.Item.Should().BeNull();
    }

    [Fact]
    public async Task A_malformed_code_is_not_looked_up()
    {
        var (service, _) = await Setup();
        var result = await service.ParseAsync("6291041500245");
        result.Scan.IsValid.Should().BeFalse();
        result.Item.Should().BeNull();
    }
}
