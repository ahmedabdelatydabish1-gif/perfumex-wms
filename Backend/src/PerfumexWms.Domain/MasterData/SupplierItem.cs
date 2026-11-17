using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

public sealed class SupplierItem : BaseEntity
{
    private SupplierItem() { }

    public SupplierItem(
        Guid supplierId,
        Guid itemId,
        string supplierItemCode,
        decimal priceReference,
        string currencyCode = "SAR",
        decimal moq = 1,
        int leadTimeDays = 7,
        string status = "Active")
    {
        if (string.IsNullOrWhiteSpace(supplierItemCode)) throw new ArgumentException("Supplier item code required.", nameof(supplierItemCode));
        SupplierId = supplierId;
        ItemId = itemId;
        SupplierItemCode = supplierItemCode.Trim();
        PriceReference = Math.Max(0, priceReference);
        CurrencyCode = string.IsNullOrWhiteSpace(currencyCode) ? "SAR" : currencyCode.Trim().ToUpperInvariant();
        Moq = Math.Max(1, moq);
        LeadTimeDays = Math.Max(0, leadTimeDays);
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
    }

    public Guid SupplierId { get; private set; }
    public Supplier? Supplier { get; private set; }
    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }
    public string SupplierItemCode { get; private set; } = string.Empty;
    public decimal PriceReference { get; private set; }
    public string CurrencyCode { get; private set; } = "SAR";
    public decimal Moq { get; private set; } = 1;
    public int LeadTimeDays { get; private set; } = 7;
    public string Status { get; private set; } = "Active";

    public void Update(string supplierItemCode, decimal priceReference, string currencyCode, decimal moq, int leadTimeDays, string status)
    {
        SupplierItemCode = supplierItemCode.Trim();
        PriceReference = Math.Max(0, priceReference);
        CurrencyCode = currencyCode.Trim().ToUpperInvariant();
        Moq = Math.Max(1, moq);
        LeadTimeDays = Math.Max(0, leadTimeDays);
        Status = status.Trim();
    }
}
