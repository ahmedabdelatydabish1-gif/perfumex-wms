using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

public sealed class ProductConditionLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions) : EntityLookupProvider<ProductCondition>(context, currentUser, permissions)
{
    public override string Name => "product-conditions";
    protected override string RequiredPermission => "ProductCondition.View";
    protected override Expression<Func<ProductCondition, bool>> IsActive => x => x.IsActive;
    protected override LookupItem ToItem(ProductCondition x) => new(x.Id, x.Code, LookupDisplay.Pick(x.NameAr, x.NameEn, x.Code), x.NameAr, x.NameEn, x.DefaultStockStatus, x.IsActive, new Dictionary<string, object?> { { "isSellable", x.IsSellable }, { "isQcRequired", x.IsQcRequired }, { "allowedOperations", x.AllowedOperations } });
}
