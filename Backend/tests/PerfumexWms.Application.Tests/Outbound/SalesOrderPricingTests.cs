using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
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

/// <summary>tasks20 T122 and T123 (F36): sales order prices in AED with the VAT rate from config (5%), totals that add up.</summary>
public sealed class SalesOrderPricingTests
{
    [Theory]
    [InlineData(10, 120.00, 0.05, 1200.00, 60.00, 1260.00)]
    [InlineData(3, 33.33, 0.05, 99.99, 5.00, 104.99)]     // 4.9995 rounds half away from zero to 5.00
    [InlineData(1, 0.10, 0.05, 0.10, 0.01, 0.11)]         // 0.005 rounds up, not to even
    [InlineData(7, 89.90, 0.00, 629.30, 0.00, 629.30)]    // zero-rated
    [InlineData(2.5, 41.00, 0.05, 102.50, 5.13, 107.63)]  // a fractional quantity (litres of oil)
    public void A_line_is_net_plus_vat_rounded_to_fils(decimal qty, decimal price, decimal rate, decimal net, decimal vat, decimal total)
    {
        Assert.Equal((net, vat, total), SalesPricing.Line(qty, price, rate));
    }

    [Theory]
    [InlineData(-1, 10, 0.05)]
    [InlineData(1, -10, 0.05)]
    [InlineData(1, 10, 1.0)]
    public void Impossible_values_are_refused(decimal qty, decimal price, decimal rate)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => SalesPricing.Line(qty, price, rate));
    }

    private sealed record World(TestDbContext Db, Customer Customer, Warehouse Warehouse, Item Priced, Item Unpriced, Uom Uom);

    private static async Task<World> SeedAsync()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var uom = new Uom("PCS", "Piece");
        var customer = new Customer("CUS-1", "Al Noor Trading");
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var priced = new Item("PF-1", "Amber Night 100ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, Guid.NewGuid());
        priced.SetListPrice(185.50m);
        var unpriced = new Item("PF-2", "Rose Dawn 50ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, Guid.NewGuid());
        db.AddRange(uom, customer, warehouse, priced, unpriced);
        await db.SaveChangesAsync();
        return new World(db, customer, warehouse, priced, unpriced, uom);
    }

    private static CreateSalesOrderRequest Order(World w, params CreateSalesOrderLineRequest[] lines) =>
        new(w.Customer.Id, w.Warehouse.Id, null, null, null, null, null, null, null, null, null, null, null, lines);

    private static CreateSalesOrderLineRequest Line(Item item, decimal qty, Uom uom, decimal? price = null) => new(item.Id, qty, uom.Id, null, null, null, null, price);

    [Fact]
    public async Task The_order_takes_the_currency_and_vat_rate_from_config_and_totals_the_lines()
    {
        var w = await SeedAsync();
        var service = new SalesOrderService(w.Db, Options.Create(new SalesOptions { CurrencyCode = "AED", VatRate = 0.05m }));

        // Line 1 uses the item's list price (185.50); line 2 has its own price.
        var dto = await service.CreateAsync(Order(w, Line(w.Priced, 12, w.Uom), Line(w.Unpriced, 5, w.Uom, 99.95m)));

        Assert.Equal(("AED", 0.05m), (dto.CurrencyCode, dto.VatRate));
        var lines = dto.Lines.OrderBy(l => l.LineNumber).ToList();
        Assert.Equal((185.50m, 2226.00m, 111.30m, 2337.30m), (lines[0].UnitPrice, lines[0].NetAmount, lines[0].VatAmount, lines[0].LineTotal));
        Assert.Equal((99.95m, 499.75m, 24.99m, 524.74m), (lines[1].UnitPrice, lines[1].NetAmount, lines[1].VatAmount, lines[1].LineTotal));
        Assert.Equal((2725.75m, 136.29m, 2862.04m), (dto.Subtotal, dto.VatTotal, dto.GrandTotal));
        Assert.Equal(dto.Subtotal + dto.VatTotal, dto.GrandTotal);
    }

    [Fact]
    public async Task A_line_without_its_own_price_or_a_list_price_is_refused_not_priced_at_zero()
    {
        var w = await SeedAsync();
        var error = await Assert.ThrowsAsync<AppException>(() => new SalesOrderService(w.Db).CreateAsync(Order(w, Line(w.Priced, 1, w.Uom), Line(w.Unpriced, 1, w.Uom))));
        Assert.Equal("lines[1].unitPrice", Assert.Single(error.Errors).Field);
        Assert.Empty(w.Db.SalesOrders);
    }

    [Fact]
    public async Task A_saved_order_keeps_its_rate_when_the_config_changes()
    {
        var w = await SeedAsync();
        var created = await new SalesOrderService(w.Db, Options.Create(new SalesOptions { VatRate = 0.05m })).CreateAsync(Order(w, Line(w.Priced, 2, w.Uom)));

        var later = await new SalesOrderService(w.Db, Options.Create(new SalesOptions { VatRate = 0.10m })).GetByIdAsync(created.Id);

        Assert.Equal(0.05m, later!.VatRate);
        Assert.Equal(18.55m, later.VatTotal);
    }

    [Fact]
    public void A_vat_rate_of_100_percent_or_more_in_config_stops_the_service()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        Assert.Throws<InvalidOperationException>(() => new SalesOrderService(db, Options.Create(new SalesOptions { VatRate = 5m })));
    }
}
