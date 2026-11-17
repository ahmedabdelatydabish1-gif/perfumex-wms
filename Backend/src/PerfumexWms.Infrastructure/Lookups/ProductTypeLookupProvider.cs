using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Product Types as managed reference data select. Visible with Item.View permission.</summary>
public sealed class ProductTypeLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<ProductType>(context, currentUser, permissions)
{
    public override string Name => "product-types";

    protected override string RequiredPermission => "Item.View";

    protected override Expression<Func<ProductType, bool>> IsActive => pt => pt.IsActive;

    protected override LookupItem ToItem(ProductType pt) => new(
        pt.Id,
        pt.Code,
        LookupDisplay.Pick(pt.NameAr, pt.Name, pt.Code),
        pt.NameAr,
        pt.Name,
        pt.Description,
        pt.IsActive,
        new Dictionary<string, object?>());
}
