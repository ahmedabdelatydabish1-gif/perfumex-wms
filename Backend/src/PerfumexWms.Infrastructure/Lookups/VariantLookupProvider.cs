using System.Linq.Expressions;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Variant lookup matching variant SKU, barcode, size, concentration with Item parent dependency.</summary>
public sealed class VariantLookupProvider(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : EntityLookupProvider<ProductVariant>(context, currentUser, permissions)
{
    public override string Name => "variants";
    protected override string RequiredPermission => "Item.View";
    public override string? ParentLookupName => "items";

    protected override Expression<Func<ProductVariant, bool>> IsActive => v => v.Status == "Active";

    protected override Expression<Func<ProductVariant, bool>>? ParentFilter(Guid parentId) =>
        v => v.ItemId == parentId;

    protected override Expression<Func<ProductVariant, bool>>? SearchPrefilter(string term) =>
        v => v.VariantSku.Contains(term) || (v.Barcode != null && v.Barcode.Contains(term)) || (v.Size != null && v.Size.Contains(term));

    protected override LookupItem ToItem(ProductVariant v) =>
        new(
            v.Id,
            v.VariantSku,
            v.VariantSku,
            null,
            v.VariantSku,
            string.Join(" · ", new[] { v.Size, v.Concentration, v.PackagingType, v.Barcode }.Where(x => !string.IsNullOrWhiteSpace(x))),
            v.Status == "Active",
            new Dictionary<string, object?>
            {
                { "itemId", v.ItemId },
                { "size", v.Size },
                { "concentration", v.Concentration },
                { "packagingType", v.PackagingType },
                { "barcode", v.Barcode },
                { "weightKg", v.WeightKg }
            });
}
