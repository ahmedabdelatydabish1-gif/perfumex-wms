using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Warehouse or Global inventory policies (P7-11).
/// Negative stock policy (default: disallowed), requiring approval exception path.
/// </summary>
public sealed class StockPolicySetting : BaseEntity
{
    private StockPolicySetting() { }

    public StockPolicySetting(
        Guid? warehouseId = null,
        bool allowNegativeStock = false,
        bool requireApprovalForNegativeStock = true,
        bool autoExpireBatches = true,
        bool fefoSelectionEnforced = true,
        string? notes = null)
    {
        WarehouseId = warehouseId;
        AllowNegativeStock = allowNegativeStock;
        RequireApprovalForNegativeStock = requireApprovalForNegativeStock;
        AutoExpireBatches = autoExpireBatches;
        FefoSelectionEnforced = fefoSelectionEnforced;
        Notes = notes?.Trim();
    }

    public Guid? WarehouseId { get; private set; }
    public Warehouse? Warehouse { get; private set; }

    public bool AllowNegativeStock { get; private set; } = false;
    public bool RequireApprovalForNegativeStock { get; private set; } = true;
    public bool AutoExpireBatches { get; private set; } = true;
    public bool FefoSelectionEnforced { get; private set; } = true;
    public string? Notes { get; private set; }

    public void Update(
        bool allowNegativeStock,
        bool requireApprovalForNegativeStock,
        bool autoExpireBatches,
        bool fefoSelectionEnforced,
        string? notes)
    {
        AllowNegativeStock = allowNegativeStock;
        RequireApprovalForNegativeStock = requireApprovalForNegativeStock;
        AutoExpireBatches = autoExpireBatches;
        FefoSelectionEnforced = fefoSelectionEnforced;
        Notes = notes?.Trim();
    }
}
