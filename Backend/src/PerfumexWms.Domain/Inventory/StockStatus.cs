using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Predefined and configurable stock status with an Available flag.
/// Used to gate stock allocations and sales dispatches.
/// </summary>
public sealed class StockStatus : BaseEntity
{
    private StockStatus() { }

    public StockStatus(string code, string name, string? nameAr, bool isAvailable, string? description = null, bool isSystem = true)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));
        Code = code.Trim();
        Name = name.Trim();
        NameAr = nameAr?.Trim();
        IsAvailable = isAvailable;
        Description = description?.Trim();
        IsSystem = isSystem;
        IsActive = true;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? NameAr { get; private set; }
    public bool IsAvailable { get; private set; }
    public bool IsAvailableForSale => IsAvailable;
    public string? Description { get; private set; }
    public bool IsSystem { get; private set; } = true;
    public bool IsActive { get; private set; } = true;

    public void Update(string name, string? nameAr, bool isAvailable, string? description, bool isActive)
    {
        Name = name.Trim();
        NameAr = nameAr?.Trim();
        IsAvailable = isAvailable;
        Description = description?.Trim();
        IsActive = isActive;
    }

    // Predefined Stock Status Constants
    public const string Available = "Available";
    public const string Reserved = "Reserved";
    public const string UnderInspection = "UnderInspection";
    public const string Quarantined = "Quarantined";
    public const string Rejected = "Rejected";
    public const string Damaged = "Damaged";
    public const string InTransit = "InTransit";
    public const string Blocked = "Blocked";
    public const string Expired = "Expired";
    public const string Returned = "Returned";
    public const string Opened = "Opened";
    public const string Tester = "Tester";
    public const string Sample = "Sample";
}
