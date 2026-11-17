using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Units of Measure as a searchable select. Visible with Item.View permission.</summary>
public sealed class UomLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<Uom>(context, currentUser, permissions)
{
    public override string Name => "uoms";

    protected override string RequiredPermission => "Item.View";

    protected override Expression<Func<Uom, bool>> IsActive => u => u.IsActive;

    protected override LookupItem ToItem(Uom u) => new(
        u.Id,
        u.Code,
        LookupDisplay.Pick(u.NameAr, u.Name, u.Code),
        u.NameAr,
        u.Name,
        u.Symbol ?? u.Category,
        u.IsActive,
        new Dictionary<string, object?>
        {
            ["symbol"] = u.Symbol,
            ["category"] = u.Category,
            ["decimalPlaces"] = u.DecimalPlaces,
        });
}
