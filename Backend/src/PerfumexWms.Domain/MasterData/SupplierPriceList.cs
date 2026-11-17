using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

public sealed class SupplierPriceList : BaseEntity
{
    private SupplierPriceList() { }

    public SupplierPriceList(
        Guid supplierId,
        string name,
        DateTime effectiveFrom,
        DateTime? effectiveTo = null,
        string currencyCode = "SAR",
        bool isActive = true,
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Pricelist name required.", nameof(name));
        SupplierId = supplierId;
        Name = name.Trim();
        EffectiveFrom = effectiveFrom;
        EffectiveTo = effectiveTo;
        CurrencyCode = string.IsNullOrWhiteSpace(currencyCode) ? "SAR" : currencyCode.Trim().ToUpperInvariant();
        IsActive = isActive;
        Notes = notes?.Trim();
    }

    public Guid SupplierId { get; private set; }
    public Supplier? Supplier { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public DateTime EffectiveFrom { get; private set; }
    public DateTime? EffectiveTo { get; private set; }
    public string CurrencyCode { get; private set; } = "SAR";
    public bool IsActive { get; private set; } = true;
    public string? Notes { get; private set; }
}
