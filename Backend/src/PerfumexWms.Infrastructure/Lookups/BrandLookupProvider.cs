using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Brands as a searchable select. Visible with Brand.View permission.</summary>
public sealed class BrandLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<Brand>(context, currentUser, permissions)
{
    public override string Name => "brands";

    protected override string RequiredPermission => "Brand.View";

    protected override Expression<Func<Brand, bool>> IsActive => b => b.IsActive;

    protected override LookupItem ToItem(Brand b) => new(
        b.Id,
        b.Code,
        LookupDisplay.Pick(b.NameAr, b.Name, b.Code),
        b.NameAr,
        b.Name,
        b.CountryCode,
        b.IsActive,
        new Dictionary<string, object?>
        {
            ["countryCode"] = b.CountryCode,
            ["manufacturerId"] = b.ManufacturerId,
            ["logoUrl"] = b.LogoUrl,
            ["classification"] = b.Classification,
        });
}
