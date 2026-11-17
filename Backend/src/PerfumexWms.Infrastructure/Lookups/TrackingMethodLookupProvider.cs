using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Tracking Methods as managed reference data select. Visible with Item.View permission.</summary>
public sealed class TrackingMethodLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<TrackingMethod>(context, currentUser, permissions)
{
    public override string Name => "tracking-methods";

    protected override string RequiredPermission => "Item.View";

    protected override Expression<Func<TrackingMethod, bool>> IsActive => tm => tm.IsActive;

    protected override LookupItem ToItem(TrackingMethod tm) => new(
        tm.Id,
        tm.Code,
        LookupDisplay.Pick(tm.NameAr, tm.Name, tm.Code),
        tm.NameAr,
        tm.Name,
        tm.Description,
        tm.IsActive,
        new Dictionary<string, object?>
        {
            ["requiresBatch"] = tm.RequiresBatch,
            ["requiresExpiry"] = tm.RequiresExpiry,
            ["requiresSerial"] = tm.RequiresSerial,
        });
}
