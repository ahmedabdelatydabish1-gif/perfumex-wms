using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Manufacturers as a searchable select. Visible with Item.View permission.</summary>
public sealed class ManufacturerLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<Manufacturer>(context, currentUser, permissions)
{
    public override string Name => "manufacturers";

    protected override string RequiredPermission => "Item.View";

    protected override Expression<Func<Manufacturer, bool>> IsActive => m => m.IsActive;

    protected override LookupItem ToItem(Manufacturer m) => new(
        m.Id,
        m.Code,
        LookupDisplay.Pick(m.NameAr, m.Name, m.Code),
        m.NameAr,
        m.Name,
        m.CountryCode,
        m.IsActive,
        new Dictionary<string, object?>
        {
            ["countryCode"] = m.CountryCode,
            ["website"] = m.Website,
        });
}
