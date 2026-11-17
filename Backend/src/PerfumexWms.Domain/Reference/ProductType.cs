using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Reference;

/// <summary>
/// Managed product types (e.g. Perfume, Fragrance oil, Alcohol/Raw material, Bottle, Cap/Sprayer, Packaging, Cosmetics, Samples).
/// </summary>
public sealed class ProductType : BaseEntity
{
    private ProductType() { }

    public ProductType(
        string code,
        string name,
        string? nameAr = null,
        string? description = null,
        bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));

        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? NameAr { get; private set; }
    public string? Description { get; private set; }
    public bool IsActive { get; private set; } = true;

    public void Update(string name, string? nameAr, string? description, bool isActive)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));
        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        IsActive = isActive;
    }
}
