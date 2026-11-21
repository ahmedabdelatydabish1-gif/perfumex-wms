using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Stock statuses read from the database, so the ids a status change posts are the real stored ids.</summary>
public sealed class StockStatusLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<StockStatus>(context, currentUser, permissions)
{
    public override string Name => "stock-statuses";

    protected override string RequiredPermission => "Inventory.View";

    protected override Expression<Func<StockStatus, bool>> IsActive => s => s.IsActive;

    protected override LookupItem ToItem(StockStatus s) => new(
        s.Id,
        s.Code,
        LookupDisplay.Pick(s.NameAr, s.Name, s.Code),
        s.NameAr,
        s.Name,
        s.IsAvailable ? "Available" : null,
        s.IsActive,
        new Dictionary<string, object?> { { "isAvailable", s.IsAvailable } });
}
