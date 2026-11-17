using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Warehouses as a searchable select: GET /api/v1/lookups/warehouses. Depends on the branch (parentId).</summary>
public sealed class WarehouseLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<Warehouse>(context, currentUser, permissions)
{
    public override string Name => "warehouses";

    public override string? ParentLookupName => "branches";

    protected override string RequiredPermission => "Warehouse.View";

    protected override Expression<Func<Warehouse, bool>> IsActive => warehouse => warehouse.IsActive;

    protected override Expression<Func<Warehouse, bool>>? ParentFilter(Guid parentId) => warehouse => warehouse.BranchId == parentId;

    protected override LookupItem ToItem(Warehouse warehouse) => new(
        warehouse.Id,
        warehouse.Code,
        warehouse.Name,
        null,
        warehouse.Name,
        warehouse.Type,
        warehouse.IsActive,
        new Dictionary<string, object?> { ["type"] = warehouse.Type, ["branchId"] = warehouse.BranchId });
}
