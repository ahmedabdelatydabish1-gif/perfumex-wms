using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Reference;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// A commercial fragrance, cosmetics or materials brand (e.g. Dior, Chanel, Creed, Amouage).
/// Holds country of origin, parent manufacturer, authenticity and distribution documents, and supplier links.
/// </summary>
public sealed class Brand : BaseEntity
{
    private Brand() { }

    public Brand(
        string code,
        string name,
        string? nameAr = null,
        string? logoUrl = null,
        string? countryCode = null,
        Guid? manufacturerId = null,
        string? website = null,
        string? classification = null,
        string? description = null,
        bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));

        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        LogoUrl = string.IsNullOrWhiteSpace(logoUrl) ? null : logoUrl.Trim();
        CountryCode = string.IsNullOrWhiteSpace(countryCode) ? null : countryCode.Trim().ToUpperInvariant();
        ManufacturerId = manufacturerId;
        Website = string.IsNullOrWhiteSpace(website) ? null : website.Trim();
        Classification = string.IsNullOrWhiteSpace(classification) ? null : classification.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string NameEn => Name;
    public ICollection<Item> Items { get; private set; } = new List<Item>();
    public string? NameAr { get; private set; }
    public string? LogoUrl { get; private set; }
    public string? CountryCode { get; private set; }
    public string? CountryOfOrigin => CountryCode;
    public Country? Country { get; private set; }
    public Guid? ManufacturerId { get; private set; }
    public Manufacturer? Manufacturer { get; private set; }
    public string? Website { get; private set; }
    public string? Classification { get; private set; }
    public string? Description { get; private set; }
    public bool IsActive { get; private set; } = true;

    public ICollection<BrandSupplier> Suppliers { get; private set; } = new List<BrandSupplier>();
    public ICollection<BrandDocument> Documents { get; private set; } = new List<BrandDocument>();

    public void Update(
        string name,
        string? nameAr,
        string? countryCode,
        Guid? manufacturerId,
        string? website,
        string? classification,
        string? description,
        bool isActive)
        => Update(name, nameAr, null, countryCode, manufacturerId, website, classification, description, isActive);

    public void Update(
        string name,
        string? nameAr,
        string? logoUrl,
        string? countryCode,
        Guid? manufacturerId,
        string? website,
        string? classification,
        string? description,
        bool isActive)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));

        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        if (logoUrl != null) LogoUrl = string.IsNullOrWhiteSpace(logoUrl) ? null : logoUrl.Trim();
        CountryCode = string.IsNullOrWhiteSpace(countryCode) ? null : countryCode.Trim().ToUpperInvariant();
        ManufacturerId = manufacturerId;
        Website = string.IsNullOrWhiteSpace(website) ? null : website.Trim();
        Classification = string.IsNullOrWhiteSpace(classification) ? null : classification.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        IsActive = isActive;
    }

    public void SetLogoUrl(string? logoUrl) => LogoUrl = string.IsNullOrWhiteSpace(logoUrl) ? null : logoUrl.Trim();
    public void UpdateCode(string code)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Code is required.", nameof(code));
        Code = code.Trim().ToUpperInvariant();
    }

    public void Deactivate() => IsActive = false;
    public void Activate() => IsActive = true;
}
