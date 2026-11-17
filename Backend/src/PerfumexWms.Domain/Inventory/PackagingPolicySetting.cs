using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Configurable policy rules for packaging units (P7-32).
/// Restrictive defaults: no mixed pallets, no mixed batches, partial opening controlled.
/// </summary>
public sealed class PackagingPolicySetting : BaseEntity
{
    private PackagingPolicySetting() { }

    public PackagingPolicySetting(
        Guid? warehouseId = null,
        bool allowMixedPallets = false,
        bool allowMixedBatches = false,
        bool allowPartialCartonOpening = false,
        bool requireScanToOpen = true,
        string? notes = null)
    {
        WarehouseId = warehouseId;
        AllowMixedPallets = allowMixedPallets;
        AllowMixedBatches = allowMixedBatches;
        AllowPartialCartonOpening = allowPartialCartonOpening;
        RequireScanToOpen = requireScanToOpen;
        Notes = notes?.Trim();
    }

    public Guid? WarehouseId { get; private set; }
    public Warehouse? Warehouse { get; private set; }

    public bool AllowMixedPallets { get; private set; } = false;
    public bool AllowMixedBatches { get; private set; } = false;
    public bool AllowPartialCartonOpening { get; private set; } = false;
    public bool RequireScanToOpen { get; private set; } = true;
    public string? Notes { get; private set; }

    public void Update(
        bool allowMixedPallets,
        bool allowMixedBatches,
        bool allowPartialCartonOpening,
        bool requireScanToOpen,
        string? notes)
    {
        AllowMixedPallets = allowMixedPallets;
        AllowMixedBatches = allowMixedBatches;
        AllowPartialCartonOpening = allowPartialCartonOpening;
        RequireScanToOpen = requireScanToOpen;
        Notes = notes?.Trim();
    }
}
