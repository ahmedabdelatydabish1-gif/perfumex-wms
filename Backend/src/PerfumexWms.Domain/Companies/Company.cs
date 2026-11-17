using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Companies;

/// <summary>A legal or operating company that owns PERFUMEX WMS data.</summary>
public sealed class Company : BaseEntity
{
    private Company() { }

    public Company(
        string code,
        string name,
        string? legalName = null,
        string? taxRegistrationNumber = null,
        string? vatNumber = null,
        string? address = null,
        string? countryCode = null,
        string? baseCurrencyCode = null,
        string? contactName = null,
        string? contactEmail = null,
        string? contactPhone = null,
        bool isActive = true)
    {
        Code = code;
        Name = name;
        LegalName = legalName;
        TaxRegistrationNumber = taxRegistrationNumber;
        VatNumber = vatNumber;
        Address = address;
        CountryCode = countryCode;
        BaseCurrencyCode = baseCurrencyCode;
        ContactName = contactName;
        ContactEmail = contactEmail;
        ContactPhone = contactPhone;
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? LegalName { get; private set; }
    public string? TaxRegistrationNumber { get; private set; }
    public string? VatNumber { get; private set; }
    public string? Address { get; private set; }
    public string? CountryCode { get; private set; }
    public string? BaseCurrencyCode { get; private set; }
    public string? ContactName { get; private set; }
    public string? ContactEmail { get; private set; }
    public string? ContactPhone { get; private set; }
    public bool IsActive { get; private set; } = true;

    public ICollection<Branch> Branches { get; private set; } = new List<Branch>();
    public ICollection<PerfumexWms.Domain.Warehouses.Warehouse> Warehouses { get; private set; } = new List<PerfumexWms.Domain.Warehouses.Warehouse>();
    public ICollection<PerfumexWms.Domain.Identity.UserCompany> UserMemberships { get; private set; } = new List<PerfumexWms.Domain.Identity.UserCompany>();
}
