using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Reference;

/// <summary>
/// A perfume or cosmetic manufacturer (e.g. Givaudan, Firmenich, IFF, L'Oreal).
/// Reference data used in item definitions, brands, and supplier tracking.
/// </summary>
public sealed class Manufacturer : BaseEntity
{
    private Manufacturer() { }

    public Manufacturer(
        string code,
        string name,
        string? nameAr = null,
        string? countryCode = null,
        string? website = null,
        string? contactEmail = null,
        string? contactPhone = null,
        string? description = null,
        bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));

        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        CountryCode = string.IsNullOrWhiteSpace(countryCode) ? null : countryCode.Trim().ToUpperInvariant();
        Website = string.IsNullOrWhiteSpace(website) ? null : website.Trim();
        ContactEmail = string.IsNullOrWhiteSpace(contactEmail) ? null : contactEmail.Trim();
        ContactPhone = string.IsNullOrWhiteSpace(contactPhone) ? null : contactPhone.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? NameAr { get; private set; }
    public string? CountryCode { get; private set; }
    public string? Website { get; private set; }
    public string? ContactEmail { get; private set; }
    public string? ContactPhone { get; private set; }
    public string? Description { get; private set; }
    public bool IsActive { get; private set; } = true;

    public void Update(
        string name,
        string? nameAr,
        string? countryCode,
        string? website,
        string? contactEmail,
        string? contactPhone,
        string? description,
        bool isActive)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));

        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        CountryCode = string.IsNullOrWhiteSpace(countryCode) ? null : countryCode.Trim().ToUpperInvariant();
        Website = string.IsNullOrWhiteSpace(website) ? null : website.Trim();
        ContactEmail = string.IsNullOrWhiteSpace(contactEmail) ? null : contactEmail.Trim();
        ContactPhone = string.IsNullOrWhiteSpace(contactPhone) ? null : contactPhone.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        IsActive = isActive;
    }

    public void Deactivate() => IsActive = false;
    public void Activate() => IsActive = true;
}
