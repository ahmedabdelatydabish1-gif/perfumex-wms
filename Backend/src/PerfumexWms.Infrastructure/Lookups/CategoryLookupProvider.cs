using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Categories as a searchable select. Supports parentId for hierarchical drill-down.</summary>
public sealed class CategoryLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<ItemCategory>(context, currentUser, permissions)
{
    public override string Name => "categories";

    public override string? ParentLookupName => "categories";

    protected override string RequiredPermission => "Category.View";

    protected override Expression<Func<ItemCategory, bool>> IsActive => c => c.IsActive;

    protected override Expression<Func<ItemCategory, bool>>? ParentFilter(Guid parentId) => c => c.ParentId == parentId;

    protected override IReadOnlyDictionary<string, Expression<Func<ItemCategory, bool>>> Contexts =>
        new Dictionary<string, Expression<Func<ItemCategory, bool>>>
        {
            ["root"] = c => c.ParentId == null,
        };

    protected override LookupItem ToItem(ItemCategory c) => new(
        c.Id,
        c.Code,
        LookupDisplay.Pick(c.NameAr, c.Name, c.Code),
        c.NameAr,
        c.Name,
        c.DefaultStorageType,
        c.IsActive,
        new Dictionary<string, object?>
        {
            ["parentId"] = c.ParentId,
            ["defaultStorageType"] = c.DefaultStorageType,
            ["defaultTrackingMethodId"] = c.DefaultTrackingMethodId,
            ["defaultUomId"] = c.DefaultUomId,
        });
}
