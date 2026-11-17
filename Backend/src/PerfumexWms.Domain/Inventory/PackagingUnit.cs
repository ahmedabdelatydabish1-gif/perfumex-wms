using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Packaging unit tracking (Pallet / Carton) with nested hierarchies and location tracking (P7-30).
/// </summary>
public sealed class PackagingUnit : BaseEntity
{
    private readonly List<PackagingUnit> _childUnits = [];

    private PackagingUnit() { }

    public PackagingUnit(
        string type,
        string barcode,
        Guid warehouseId,
        Guid locationId,
        Guid uomId,
        decimal quantity,
        Guid? parentId = null,
        Guid? itemId = null,
        Guid? productVariantId = null,
        Guid? batchId = null,
        string status = "Intact",
        bool isOpened = false,
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(type)) throw new ArgumentException("Packaging unit type is required.", nameof(type));
        if (string.IsNullOrWhiteSpace(barcode)) throw new ArgumentException("Barcode is required.", nameof(barcode));
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse is required.", nameof(warehouseId));
        if (locationId == Guid.Empty) throw new ArgumentException("Location is required.", nameof(locationId));
        if (uomId == Guid.Empty) throw new ArgumentException("UOM is required.", nameof(uomId));

        Type = type.Trim();
        Barcode = barcode.Trim();
        WarehouseId = warehouseId;
        LocationId = locationId;
        UomId = uomId;
        Quantity = quantity;
        ParentId = parentId;
        ItemId = itemId;
        ProductVariantId = productVariantId;
        BatchId = batchId;
        Status = string.IsNullOrWhiteSpace(status) ? "Intact" : status.Trim();
        IsOpened = isOpened;
        Notes = notes?.Trim();
    }

    public string Type { get; private set; } = "Pallet"; // Pallet, Carton, Case, Tote
    public string Barcode { get; private set; } = string.Empty;

    public Guid? ParentId { get; private set; }
    public PackagingUnit? Parent { get; private set; }
    public IReadOnlyCollection<PackagingUnit> ChildUnits => _childUnits.AsReadOnly();

    public Guid? ItemId { get; private set; }
    public Item? Item { get; private set; }

    public Guid? ProductVariantId { get; private set; }
    public ProductVariant? ProductVariant { get; private set; }

    public Guid? BatchId { get; private set; }
    public Batch? Batch { get; private set; }

    public decimal Quantity { get; private set; }

    public Guid UomId { get; private set; }
    public Uom Uom { get; private set; } = null!;

    public Guid WarehouseId { get; private set; }
    public Warehouse Warehouse { get; private set; } = null!;

    public Guid LocationId { get; private set; }
    public Location Location { get; private set; } = null!;

    public string Status { get; private set; } = "Intact"; // Intact, Partial, Depleted, Damaged, Quarantined
    public bool IsOpened { get; private set; }
    public DateTime? OpenedAt { get; private set; }
    public string? OpenedByUserId { get; private set; }

    public string? Notes { get; private set; }

    public void AddChildUnit(PackagingUnit child)
    {
        ArgumentNullException.ThrowIfNull(child);
        child.ParentId = Id;
        _childUnits.Add(child);
    }

    public void OpenCarton(string userId, decimal? remainingQuantity = null)
    {
        IsOpened = true;
        Status = "Partial";
        OpenedAt = DateTime.UtcNow;
        OpenedByUserId = userId;
        if (remainingQuantity.HasValue)
        {
            Quantity = remainingQuantity.Value;
        }
    }

    public void ReduceQuantity(decimal delta)
    {
        Quantity = Math.Max(0, Quantity - delta);
        if (Quantity == 0)
        {
            Status = "Depleted";
        }
        else
        {
            Status = "Partial";
        }
    }

    public void Move(Guid targetWarehouseId, Guid targetLocationId)
    {
        WarehouseId = targetWarehouseId;
        LocationId = targetLocationId;
        foreach (var child in _childUnits)
        {
            child.Move(targetWarehouseId, targetLocationId);
        }
    }

    public void UpdateStatus(string status)
    {
        Status = status.Trim();
    }
}
