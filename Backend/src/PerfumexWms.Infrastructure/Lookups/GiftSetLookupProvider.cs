using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

public sealed class GiftSetLookupProvider(AppDbContext context,ICurrentUser currentUser,IPermissionAuthorizer permissions):EntityLookupProvider<GiftSetDefinition>(context,currentUser,permissions)
{
    public override string Name=>"gift-sets";
    protected override string RequiredPermission=>"GiftSet.View";
    protected override Expression<Func<GiftSetDefinition,bool>> IsActive=>x=>x.Status=="Active";
    protected override LookupItem ToItem(GiftSetDefinition x)=>new(x.Id,x.BundleSku,LookupDisplay.Pick(x.NameAr,x.NameEn,x.BundleSku),x.NameAr,x.NameEn,x.Type,x.Status=="Active",new Dictionary<string,object?>{{"type",x.Type},{"barcode",x.Barcode}});
}
