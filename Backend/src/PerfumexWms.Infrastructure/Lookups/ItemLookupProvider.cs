using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Item lookup matching SKU, bilingual names, barcode, and brand with size/concentration context.</summary>
public sealed class ItemLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<Item>(context, currentUser, permissions)
{
    public override string Name => "items";
    protected override string RequiredPermission => "Item.View";
    public override string? ParentLookupName => "brands";

    protected override Expression<Func<Item, bool>> IsActive => i => i.Status == "Active" && !i.IsDraft;

    protected override Expression<Func<Item, bool>>? ParentFilter(Guid parentId) => i => i.BrandId == parentId;

    protected override Expression<Func<Item, bool>>? SearchPrefilter(string term) =>
        i => i.Sku.Contains(term) || i.NameEn.Contains(term) || (i.NameAr != null && i.NameAr.Contains(term)) || (i.Barcode != null && i.Barcode.Contains(term)) || (i.Brand != null && i.Brand.Name.Contains(term));

    protected override LookupItem ToItem(Item i) =>
        new(
            i.Id,
            i.Sku,
            LookupDisplay.Pick(i.NameAr, i.NameEn, i.Sku),
            i.NameAr,
            i.NameEn,
            string.Join(" · ", new[] { i.Brand != null ? i.Brand.Name : null, i.Size, i.Concentration }.Where(x => !string.IsNullOrWhiteSpace(x))),
            i.Status == "Active" && !i.IsDraft,
            new Dictionary<string, object?>
            {
                { "brandId", i.BrandId },
                { "categoryId", i.CategoryId },
                { "productTypeId", i.ProductTypeId },
                { "size", i.Size },
                { "concentration", i.Concentration },
                { "barcode", i.Barcode }
            });
}
