using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

public sealed class CustomerLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions) : EntityLookupProvider<Customer>(context, currentUser, permissions)
{
    public override string Name => "customers";
    protected override string RequiredPermission => "Customer.View";
    protected override Expression<Func<Customer, bool>> IsActive => x => x.Status == "Active";
    protected override LookupItem ToItem(Customer x) => new(x.Id, x.Code, LookupDisplay.Pick(x.NameAr, x.NameEn, x.Code), x.NameAr, x.NameEn, string.Join(" · ", new[] { x.Type, x.City, x.ContactPhone }.Where(v => !string.IsNullOrWhiteSpace(v))), x.Status == "Active", new Dictionary<string, object?> { { "countryCode", x.CountryCode }, { "city", x.City }, { "type", x.Type } });
}
