using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Inbound;

/// <summary>tasks20 T241: an ASN names records someone chose; v1 used to put the first supplier, warehouse or item in their place.</summary>
public sealed class AsnCreateTests
{
    private sealed record World(TestDbContext Db, Supplier Supplier, Warehouse Warehouse, Item Item, Uom Uom);

    private static async Task<World> SeedAsync()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var uom = new Uom("EA", "Each");
        var supplier = new Supplier("SUP-1", "First Supplier");
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var item = new Item("PF-1", "Amber Night", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, Guid.NewGuid());
        db.AddRange(uom, supplier, warehouse, item);
        await db.SaveChangesAsync();
        return new World(db, supplier, warehouse, item, uom);
    }

    [Fact]
    public async Task Unknown_or_missing_references_are_refused_with_the_fields_named()
    {
        var w = await SeedAsync();
        var request = new CreateAsnRequest(Guid.NewGuid(), null, DateTime.UtcNow.AddDays(1), Guid.Empty, null, null, null, null,
            [new CreateAsnLineRequest(Guid.NewGuid(), 5, w.Uom.Id), new CreateAsnLineRequest(w.Item.Id, 0, w.Uom.Id)]);

        var error = await Assert.ThrowsAsync<AppException>(() => new AsnService(w.Db).CreateAsnAsync(request));

        Assert.Equal(400, error.StatusCode);
        Assert.Equal(["supplierId", "warehouseId", "lines[0].itemId", "lines[1].expectedQuantity"], error.Errors.Select(e => e.Field).ToList());
        Assert.Empty(w.Db.Asns);
    }

    [Fact]
    public async Task An_empty_line_list_is_refused()
    {
        var w = await SeedAsync();
        var error = await Assert.ThrowsAsync<AppException>(() => new AsnService(w.Db).CreateAsnAsync(
            new CreateAsnRequest(w.Supplier.Id, null, DateTime.UtcNow, w.Warehouse.Id, null, null, null, null, [])));
        Assert.Contains(error.Errors, e => e.Field == "lines");
    }

    [Fact]
    public async Task A_valid_asn_keeps_exactly_what_was_sent_and_takes_the_items_base_unit_when_none_is_given()
    {
        var w = await SeedAsync();
        var created = await new AsnService(w.Db).CreateAsnAsync(new CreateAsnRequest(w.Supplier.Id, "PO-1", DateTime.UtcNow.AddDays(2), w.Warehouse.Id, null, null, null, null,
            [new CreateAsnLineRequest(w.Item.Id, 12, Guid.Empty, ExpectedBatchCode: "B-1")]));

        var asn = await w.Db.Asns.Include(a => a.Lines).SingleAsync(a => a.Id == created.Id);
        Assert.Equal("Draft", asn.Status);
        Assert.Equal(w.Supplier.Id, asn.SupplierId);
        Assert.Null(asn.CarrierName); // nothing invented
        var line = Assert.Single(asn.Lines);
        Assert.Equal((w.Item.Id, 12m, w.Uom.Id, "B-1"), (line.ItemId, line.ExpectedQuantity, line.UomId, line.ExpectedBatchCode));
    }
}
