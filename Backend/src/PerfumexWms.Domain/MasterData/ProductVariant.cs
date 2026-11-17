using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Variant of an Item (e.g. Size 100ml vs 50ml, EDP vs EDT, Tester packaging).
/// Maintains independent barcode, dimensions, and inventory allocation.
/// </summary>
public sealed class ProductVariant : BaseEntity
{
    private ProductVariant() { }

    public ProductVariant(
        Guid itemId,
        string variantSku,
        string? size,
        string? concentration,
        string? gender = null,
        string? packagingType = null,
        string? barcode = null,
        decimal? weightKg = null,
        decimal? lengthCm = null,
        decimal? widthCm = null,
        decimal? heightCm = null,
        string status = "Active")
    {
        if (string.IsNullOrWhiteSpace(variantSku)) throw new ArgumentException("Variant SKU is required.", nameof(variantSku));

        ItemId = itemId;
        VariantSku = variantSku.Trim().ToUpperInvariant();
        Size = string.IsNullOrWhiteSpace(size) ? null : size.Trim();
        Concentration = string.IsNullOrWhiteSpace(concentration) ? null : concentration.Trim();
        Gender = string.IsNullOrWhiteSpace(gender) ? null : gender.Trim();
        PackagingType = string.IsNullOrWhiteSpace(packagingType) ? null : packagingType.Trim();
        Barcode = string.IsNullOrWhiteSpace(barcode) ? null : barcode.Trim().ToUpperInvariant();
        WeightKg = weightKg;
        LengthCm = lengthCm;
        WidthCm = widthCm;
        HeightCm = heightCm;
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
    }

    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }
    public string VariantSku { get; private set; } = string.Empty;
    public string NameEn => !string.IsNullOrWhiteSpace(Size) ? $"{Size} {Concentration}".Trim() : VariantSku;
    public string? Size { get; private set; }
    public string? Concentration { get; private set; }
    public string? Gender { get; private set; }
    public string? PackagingType { get; private set; }
    public string? Barcode { get; private set; }
    public decimal? WeightKg { get; private set; }
    public decimal? LengthCm { get; private set; }
    public decimal? WidthCm { get; private set; }
    public decimal? HeightCm { get; private set; }
    public string Status { get; private set; } = "Active";

    public void Update(
        string? size,
        string? concentration,
        string? gender,
        string? packagingType,
        string? barcode,
        decimal? weightKg,
        decimal? lengthCm,
        decimal? widthCm,
        decimal? heightCm,
        string status)
    {
        Size = string.IsNullOrWhiteSpace(size) ? null : size.Trim();
        Concentration = string.IsNullOrWhiteSpace(concentration) ? null : concentration.Trim();
        Gender = string.IsNullOrWhiteSpace(gender) ? null : gender.Trim();
        PackagingType = string.IsNullOrWhiteSpace(packagingType) ? null : packagingType.Trim();
        Barcode = string.IsNullOrWhiteSpace(barcode) ? null : barcode.Trim().ToUpperInvariant();
        WeightKg = weightKg;
        LengthCm = lengthCm;
        WidthCm = widthCm;
        HeightCm = heightCm;
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
    }

    public void Deactivate() => Status = "Inactive";
    public void Activate() => Status = "Active";
}
