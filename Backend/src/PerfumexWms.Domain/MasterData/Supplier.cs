using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Reference;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Supplier entity representing fragrance houses, raw material suppliers, packaging manufacturers, and distributors.
/// Supports multiple contacts, brand relationships, catalog price lists, and compliance documents.
/// </summary>
public sealed class Supplier : BaseEntity
{
    private readonly List<SupplierContact> _contacts = [];
    private readonly List<SupplierDocument> _documents = [];
    private readonly List<SupplierBrand> _brands = [];
    private readonly List<SupplierItem> _items = [];
    private readonly List<SupplierPerformanceRecord> _performanceRecords = [];

    private Supplier() { }

    public Supplier(
        string code,
        string nameEn,
        string? nameAr = null,
        string type = "Distributor",
        string? address = null,
        string? countryCode = null,
        string? phone = null,
        string? email = null,
        string? taxNumber = null,
        string currencyCode = "SAR",
        string? paymentTermsRef = null,
        string status = "Active")
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Supplier code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(nameEn)) throw new ArgumentException("Supplier English name is required.", nameof(nameEn));

        Code = code.Trim().ToUpperInvariant();
        NameEn = nameEn.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        Type = string.IsNullOrWhiteSpace(type) ? "Distributor" : type.Trim();
        Address = string.IsNullOrWhiteSpace(address) ? null : address.Trim();
        CountryCode = string.IsNullOrWhiteSpace(countryCode) ? null : countryCode.Trim().ToUpperInvariant();
        Phone = string.IsNullOrWhiteSpace(phone) ? null : phone.Trim();
        Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
        TaxNumber = string.IsNullOrWhiteSpace(taxNumber) ? null : taxNumber.Trim();
        CurrencyCode = string.IsNullOrWhiteSpace(currencyCode) ? "SAR" : currencyCode.Trim().ToUpperInvariant();
        PaymentTermsRef = string.IsNullOrWhiteSpace(paymentTermsRef) ? null : paymentTermsRef.Trim();
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
    }

    public string Code { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string Name => NameEn;
    public string? NameAr { get; private set; }
    public string Type { get; private set; } = "Distributor";
    public string? Address { get; private set; }
    public string? CountryCode { get; private set; }
    public Country? Country { get; private set; }
    public string? Phone { get; private set; }
    public string? Email { get; private set; }
    public string? TaxNumber { get; private set; }
    public string CurrencyCode { get; private set; } = "SAR";
    public string? PaymentTermsRef { get; private set; }
    public string Status { get; private set; } = "Active";

    public IReadOnlyCollection<SupplierContact> Contacts => _contacts.AsReadOnly();
    public IReadOnlyCollection<SupplierDocument> Documents => _documents.AsReadOnly();
    public IReadOnlyCollection<SupplierBrand> Brands => _brands.AsReadOnly();
    public IReadOnlyCollection<SupplierItem> Items => _items.AsReadOnly();
    public IReadOnlyCollection<SupplierPerformanceRecord> PerformanceRecords => _performanceRecords.AsReadOnly();

    public void Update(
        string nameEn,
        string? nameAr,
        string type,
        string? address,
        string? countryCode,
        string? phone,
        string? email,
        string? taxNumber,
        string currencyCode,
        string? paymentTermsRef,
        string status)
    {
        if (string.IsNullOrWhiteSpace(nameEn)) throw new ArgumentException("Supplier English name is required.", nameof(nameEn));

        NameEn = nameEn.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        Type = string.IsNullOrWhiteSpace(type) ? "Distributor" : type.Trim();
        Address = string.IsNullOrWhiteSpace(address) ? null : address.Trim();
        CountryCode = string.IsNullOrWhiteSpace(countryCode) ? null : countryCode.Trim().ToUpperInvariant();
        Phone = string.IsNullOrWhiteSpace(phone) ? null : phone.Trim();
        Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
        TaxNumber = string.IsNullOrWhiteSpace(taxNumber) ? null : taxNumber.Trim();
        CurrencyCode = string.IsNullOrWhiteSpace(currencyCode) ? "SAR" : currencyCode.Trim().ToUpperInvariant();
        PaymentTermsRef = string.IsNullOrWhiteSpace(paymentTermsRef) ? null : paymentTermsRef.Trim();
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
    }

    public void Deactivate()
    {
        Status = "Inactive";
    }

    public void AddContact(SupplierContact contact) => _contacts.Add(contact);
    public void AddDocument(SupplierDocument document) => _documents.Add(document);
    public void AddBrand(SupplierBrand brand) => _brands.Add(brand);
    public void AddItem(SupplierItem item) => _items.Add(item);
    public void AddPerformanceRecord(SupplierPerformanceRecord record) => _performanceRecords.Add(record);
}
