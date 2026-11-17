using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Pre-assembled or on-demand Gift Sets / bundles combining multiple perfume items or variants.
/// </summary>
public sealed class GiftSetDefinition : BaseEntity
{
    private GiftSetDefinition() { }

    public GiftSetDefinition(
        string bundleSku,
        string nameEn,
        string? nameAr = null,
        string type = "PreAssembled",
        string? packagingMaterials = null,
        string? assemblyMethod = null,
        string? barcode = null,
        string status = "Active")
    {
        if (string.IsNullOrWhiteSpace(bundleSku)) throw new ArgumentException("Bundle SKU is required.", nameof(bundleSku));
        if (string.IsNullOrWhiteSpace(nameEn)) throw new ArgumentException("English name is required.", nameof(nameEn));

        BundleSku = bundleSku.Trim().ToUpperInvariant();
        NameEn = nameEn.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        Type = string.IsNullOrWhiteSpace(type) ? "PreAssembled" : type.Trim();
        PackagingMaterials = string.IsNullOrWhiteSpace(packagingMaterials) ? null : packagingMaterials.Trim();
        AssemblyMethod = string.IsNullOrWhiteSpace(assemblyMethod) ? null : assemblyMethod.Trim();
        Barcode = string.IsNullOrWhiteSpace(barcode) ? null : barcode.Trim().ToUpperInvariant();
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
    }

    public string BundleSku { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string? NameAr { get; private set; }
    public string Type { get; private set; } = "PreAssembled";
    public string? PackagingMaterials { get; private set; }
    public string? AssemblyMethod { get; private set; }
    public string? Barcode { get; private set; }
    public string Status { get; private set; } = "Active";

    public ICollection<GiftSetComponent> Components { get; private set; } = new List<GiftSetComponent>();

    public void Update(
        string nameEn,
        string? nameAr,
        string type,
        string? packagingMaterials,
        string? assemblyMethod,
        string? barcode,
        string status)
    {
        if (string.IsNullOrWhiteSpace(nameEn)) throw new ArgumentException("English name is required.", nameof(nameEn));

        NameEn = nameEn.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        Type = string.IsNullOrWhiteSpace(type) ? "PreAssembled" : type.Trim();
        PackagingMaterials = string.IsNullOrWhiteSpace(packagingMaterials) ? null : packagingMaterials.Trim();
        AssemblyMethod = string.IsNullOrWhiteSpace(assemblyMethod) ? null : assemblyMethod.Trim();
        Barcode = string.IsNullOrWhiteSpace(barcode) ? null : barcode.Trim().ToUpperInvariant();
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
    }
}
