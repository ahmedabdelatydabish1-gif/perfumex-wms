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
using PerfumexWms.Application.Tests.Support;

namespace PerfumexWms.Application.Tests.Outbound;

/// <summary>tasks20 T124 (credit check holds the order) and T125 (release by a person with a reason), F37.</summary>
public sealed class CreditCheckTests
{
    private sealed record World(TestDbContext Db, Customer Customer, Warehouse Warehouse, Item Item, Uom Uom, SalesOrderService Service);

    /// <summary>Limit 5,000 AED, owing 1,000 now. Item at 100 AED: 10 units = 1,050 with VAT.</summary>
    private static async Task<World> SeedAsync(decimal? limit = 5000m, decimal owed = 1000m)
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var uom = new Uom("PCS", "Piece");
        var customer = new Customer("CUS-1", "Al Noor Trading");
        customer.SetCredit(limit, owed);
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var item = new Item("PF-1", "Amber Night 100ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, Guid.NewGuid());
        item.SetListPrice(100m);
        db.AddRange(uom, customer, warehouse, item);
        await db.SaveChangesAsync();
        return new World(db, customer, warehouse, item, uom, new SalesOrderService(db));
    }

    private static Task<SalesOrderDto> OrderAsync(World w, decimal qty) => w.Service.CreateAsync(new CreateSalesOrderRequest(
        w.Customer.Id, w.Warehouse.Id, null, null, null, null, null, null, null, null, null, null, null,
        [new CreateSalesOrderLineRequest(w.Item.Id, qty, w.Uom.Id, null, null, null, null)]));

    [Fact]
    public async Task Within_the_limit_the_order_is_confirmed()
    {
        var w = await SeedAsync();
        var order = await OrderAsync(w, 10); // 1,000 owed + 1,050 = 2,050 <= 5,000
        var confirmed = await w.Service.ConfirmAsync(order.Id);
        Assert.Equal("Confirmed", confirmed.Status);
        Assert.False(confirmed.CreditHold);
    }

    [Fact]
    public async Task A_breach_holds_the_order_counting_the_balance_and_the_other_open_orders()
    {
        var w = await SeedAsync();
        var first = await OrderAsync(w, 20);  // 2,100
        await w.Service.ConfirmAsync(first.Id);
        var second = await OrderAsync(w, 20); // 1,000 + 2,100 + 2,100 = 5,200 > 5,000

        var error = await Assert.ThrowsAsync<AppException>(() => w.Service.ConfirmAsync(second.Id));

        Assert.Equal(409, error.StatusCode);
        Assert.Equal("credit_hold", error.Code);
        var held = await w.Service.GetByIdAsync(second.Id);
        Assert.Equal("Draft", held.Status);
        Assert.True(held.CreditHold);
        Assert.Equal((5200m, 5000m), (held.CreditExposure, held.CreditLimitAtCheck));
        // A held order cannot be confirmed by the domain either.
        var entity = await w.Db.SalesOrders.Include(o => o.Lines).SingleAsync(o => o.Id == second.Id);
        Assert.Throws<InvalidOperationException>(() => entity.Confirm());
    }

    [Fact]
    public async Task Cancelled_and_delivered_orders_do_not_count()
    {
        var w = await SeedAsync(limit: 3000m, owed: 0m);
        var cancelled = await OrderAsync(w, 20); // 2,100, then cancelled
        await w.Service.ConfirmAsync(cancelled.Id);
        await w.Service.CancelAsync(cancelled.Id, "customer changed the order");
        var next = await OrderAsync(w, 20);       // 2,100 <= 3,000 once the cancelled one is out
        Assert.Equal("Confirmed", (await w.Service.ConfirmAsync(next.Id)).Status);
    }

    [Fact]
    public async Task A_customer_without_a_limit_is_not_checked()
    {
        var w = await SeedAsync(limit: null, owed: 1_000_000m);
        var order = await OrderAsync(w, 100);
        Assert.Equal("Confirmed", (await w.Service.ConfirmAsync(order.Id)).Status);
    }

    [Fact]
    public async Task A_release_needs_a_reason_records_who_and_why_and_confirms_the_order()
    {
        var w = await SeedAsync(limit: 1000m, owed: 0m);
        var order = await OrderAsync(w, 20); // 2,100 > 1,000
        await Assert.ThrowsAsync<AppException>(() => w.Service.ConfirmAsync(order.Id));

        var noReason = await Assert.ThrowsAsync<AppException>(() => w.Service.ReleaseCreditAsync(order.Id, "finance.manager", " "));
        Assert.Equal("reason", Assert.Single(noReason.Errors).Field);

        var released = await w.Service.ReleaseCreditAsync(order.Id, "finance.manager", "Customer paid 2,000 AED by bank transfer today");

        Assert.Equal("Confirmed", released.Status);
        Assert.False(released.CreditHold);
        Assert.Equal("finance.manager", released.CreditReleasedBy);
        Assert.Equal("Customer paid 2,000 AED by bank transfer today", released.CreditReleaseReason);
        Assert.NotNull(released.CreditReleasedAt);

        var again = await Assert.ThrowsAsync<AppException>(() => w.Service.ReleaseCreditAsync(order.Id, "finance.manager", "second release"));
        Assert.Equal("not_on_credit_hold", again.Code);
    }

    [Fact]
    public void Credit_values_cannot_be_negative()
    {
        var customer = new Customer("CUS-2", "Test");
        Assert.Throws<ArgumentOutOfRangeException>(() => customer.SetCredit(-1, 0));
        Assert.Throws<ArgumentOutOfRangeException>(() => customer.SetCredit(10, -5));
    }
}

/// <summary>tasks20 T125: the release is in the audit trail with the actor, the old and new values and the reason.</summary>
public sealed class CreditReleaseAuditTests
{
    /// <summary>A known user id without company scopes in the test data (the scope rules have their own tests).</summary>
    private sealed class ScopedActor(string id) : PerfumexWms.Application.Abstractions.ICurrentUser
    {
        public string UserId { get; } = id;
        public bool IsSystemContext => true;
    }

    [Fact]
    public async Task A_release_writes_an_audit_entry_with_the_reason()
    {
        var actor = new ScopedActor("2b1d7f0e-0000-4000-8000-000000000001");
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .AddInterceptors(new PerfumexWms.Infrastructure.Persistence.AuditTrailInterceptor(actor, new Microsoft.AspNetCore.Http.HttpContextAccessor()))
            .Options;
        var db = new TestDbContext(options, actor);
        var uom = new Uom("PCS", "Piece");
        var customer = new Customer("CUS-1", "Al Noor Trading");
        customer.SetCredit(100m, 0m);
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var item = new Item("PF-1", "Amber Night", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), uom.Id, Guid.NewGuid());
        item.SetListPrice(100m);
        db.AddRange(uom, customer, warehouse, item);
        await db.SaveChangesAsync();
        var service = new SalesOrderService(db);
        var order = await service.CreateAsync(new CreateSalesOrderRequest(customer.Id, warehouse.Id, null, null, null, null, null, null, null, null, null, null, null,
            [new CreateSalesOrderLineRequest(item.Id, 5, uom.Id, null, null, null, null)]));
        await Assert.ThrowsAsync<AppException>(() => service.ConfirmAsync(order.Id));

        await service.ReleaseCreditAsync(order.Id, "finance.manager", "Paid in advance, receipt R-1");

        var entries = db.Set<PerfumexWms.Domain.Identity.AuditTrailEntry>().Where(e => e.RecordId.Contains(order.Id.ToString())).ToList();
        var release = Assert.Single(entries, e => e.NewValuesJson != null && e.NewValuesJson.Contains("Paid in advance, receipt R-1"));
        Assert.Equal(actor.UserId, release.ActorUserId);
        Assert.Contains("\"CreditHold\":true", release.OldValuesJson);
        Assert.Contains("\"Status\":2", release.NewValuesJson); // Confirmed
    }
}
