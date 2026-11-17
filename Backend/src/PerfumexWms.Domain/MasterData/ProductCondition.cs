using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Physical condition classification for inventory stock (New/Sealed, Opened, Tester, Damaged, Defective Sprayer, Quarantined).
/// Governs sellable status, QC requirements, and allowed warehouse operations.
/// </summary>
public sealed class ProductCondition : BaseEntity
{
    private ProductCondition() { }

    public ProductCondition(
        string code,
        string nameEn,
        string? nameAr,
        bool isSellable,
        bool isQcRequired,
        string defaultStockStatus = "Available",
        string? allowedOperations = null,
        int sortOrder = 0,
        bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(nameEn)) throw new ArgumentException("English name is required.", nameof(nameEn));

        Code = code.Trim().ToUpperInvariant();
        NameEn = nameEn.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        IsSellable = isSellable;
        IsQcRequired = isQcRequired;
        DefaultStockStatus = string.IsNullOrWhiteSpace(defaultStockStatus) ? "Available" : defaultStockStatus.Trim();
        AllowedOperations = string.IsNullOrWhiteSpace(allowedOperations) ? "Receive,Putaway,Inspect" : allowedOperations.Trim();
        SortOrder = sortOrder;
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string Name => NameEn;
    public string? NameAr { get; private set; }
    public bool IsSellable { get; private set; }
    public bool IsQcRequired { get; private set; }
    public string DefaultStockStatus { get; private set; } = "Available";
    public string AllowedOperations { get; private set; } = "Receive,Putaway,Inspect";
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; } = true;

    public void Update(
        string nameEn,
        string? nameAr,
        bool isSellable,
        bool isQcRequired,
        string defaultStockStatus,
        string? allowedOperations,
        int sortOrder,
        bool isActive)
    {
        if (string.IsNullOrWhiteSpace(nameEn)) throw new ArgumentException("English name is required.", nameof(nameEn));

        NameEn = nameEn.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        IsSellable = isSellable;
        IsQcRequired = isQcRequired;
        DefaultStockStatus = string.IsNullOrWhiteSpace(defaultStockStatus) ? "Available" : defaultStockStatus.Trim();
        AllowedOperations = string.IsNullOrWhiteSpace(allowedOperations) ? "Receive,Putaway,Inspect" : allowedOperations.Trim();
        SortOrder = sortOrder;
        IsActive = isActive;
    }

    public void Deactivate() => IsActive = false;
    public void Activate() => IsActive = true;
}
