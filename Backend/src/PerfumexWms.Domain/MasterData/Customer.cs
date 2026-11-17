using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Reference;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Customer entity for wholesale, retail, VIP and distributor accounts.
/// Holds addresses, delivery preferences, and minimum remaining shelf life requirements.
/// </summary>
public sealed class Customer : BaseEntity
{
    private Customer() { }

    public Customer(
        string code,
        string nameEn,
        string? nameAr = null,
        string? contactName = null,
        string? contactEmail = null,
        string? contactPhone = null,
        string? address = null,
        string? countryCode = null,
        string? city = null,
        string type = "Retail",
        string? deliveryPreferences = null,
        int minimumRemainingShelfLifeDays = 0,
        string status = "Active")
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(nameEn)) throw new ArgumentException("English name is required.", nameof(nameEn));

        Code = code.Trim().ToUpperInvariant();
        NameEn = nameEn.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        ContactName = string.IsNullOrWhiteSpace(contactName) ? null : contactName.Trim();
        ContactEmail = string.IsNullOrWhiteSpace(contactEmail) ? null : contactEmail.Trim().ToLowerInvariant();
        ContactPhone = string.IsNullOrWhiteSpace(contactPhone) ? null : contactPhone.Trim();
        Address = string.IsNullOrWhiteSpace(address) ? null : address.Trim();
        CountryCode = string.IsNullOrWhiteSpace(countryCode) ? null : countryCode.Trim().ToUpperInvariant();
        City = string.IsNullOrWhiteSpace(city) ? null : city.Trim();
        Type = string.IsNullOrWhiteSpace(type) ? "Retail" : type.Trim();
        DeliveryPreferences = string.IsNullOrWhiteSpace(deliveryPreferences) ? null : deliveryPreferences.Trim();
        MinimumRemainingShelfLifeDays = Math.Max(0, minimumRemainingShelfLifeDays);
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
    }

    public string Code { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string? NameAr { get; private set; }
    public string? ContactName { get; private set; }
    public string? ContactEmail { get; private set; }
    public string? ContactPhone { get; private set; }
    public string? Address { get; private set; }
    public string? CountryCode { get; private set; }
    public Country? Country { get; private set; }
    public string? City { get; private set; }
    public string Type { get; private set; } = "Retail";
    public string? DeliveryPreferences { get; private set; }
    public int MinimumRemainingShelfLifeDays { get; private set; }
    public string Status { get; private set; } = "Active";

    public void Update(
        string nameEn,
        string? nameAr,
        string? contactName,
        string? contactEmail,
        string? contactPhone,
        string? address,
        string? countryCode,
        string? city,
        string type,
        string? deliveryPreferences,
        int minimumRemainingShelfLifeDays,
        string status)
    {
        if (string.IsNullOrWhiteSpace(nameEn)) throw new ArgumentException("English name is required.", nameof(nameEn));

        NameEn = nameEn.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        ContactName = string.IsNullOrWhiteSpace(contactName) ? null : contactName.Trim();
        ContactEmail = string.IsNullOrWhiteSpace(contactEmail) ? null : contactEmail.Trim().ToLowerInvariant();
        ContactPhone = string.IsNullOrWhiteSpace(contactPhone) ? null : contactPhone.Trim();
        Address = string.IsNullOrWhiteSpace(address) ? null : address.Trim();
        CountryCode = string.IsNullOrWhiteSpace(countryCode) ? null : countryCode.Trim().ToUpperInvariant();
        City = string.IsNullOrWhiteSpace(city) ? null : city.Trim();
        Type = string.IsNullOrWhiteSpace(type) ? "Retail" : type.Trim();
        DeliveryPreferences = string.IsNullOrWhiteSpace(deliveryPreferences) ? null : deliveryPreferences.Trim();
        MinimumRemainingShelfLifeDays = Math.Max(0, minimumRemainingShelfLifeDays);
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
    }

    public void Deactivate() => Status = "Inactive";
    public void Activate() => Status = "Active";
}
