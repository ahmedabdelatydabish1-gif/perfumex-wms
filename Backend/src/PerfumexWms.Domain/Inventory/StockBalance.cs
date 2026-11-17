using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Aggregated on-hand stock balance at the discrete storage grain:
/// (Warehouse, Location, Item, Variant, Batch, Serial, StockStatus, Condition, UOM).
/// </summary>
public sealed class StockBalance : BaseEntity
{
    private StockBalance() { }

    public StockBalance(
        Guid warehouseId,
        Guid locationId,
        Guid itemId,
        Guid stockStatusId,
        Guid uomId,
        decimal quantity = 0,
        Guid? productVariantId = null,
        Guid? batchId = null,
        Guid? serialId = null,
        Guid? productConditionId = null,
        decimal allocatedQuantity = 0)
    {
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse is required.", nameof(warehouseId));
        if (locationId == Guid.Empty) throw new ArgumentException("Location is required.", nameof(locationId));
        if (itemId == Guid.Empty) throw new ArgumentException("Item is required.", nameof(itemId));
        if (stockStatusId == Guid.Empty) throw new ArgumentException("Stock status is required.", nameof(stockStatusId));
        if (uomId == Guid.Empty) throw new ArgumentException("UOM is required.", nameof(uomId));

        WarehouseId = warehouseId;
        LocationId = locationId;
        ItemId = itemId;
        StockStatusId = stockStatusId;
        UomId = uomId;
        Quantity = quantity;
        ProductVariantId = productVariantId;
        BatchId = batchId;
        SerialId = serialId;
        ProductConditionId = productConditionId;
        AllocatedQuantity = allocatedQuantity;
    }

    public Guid WarehouseId { get; private set; }
    public Warehouse Warehouse { get; private set; } = null!;

    public Guid LocationId { get; private set; }
    public Location Location { get; private set; } = null!;

    public Guid ItemId { get; private set; }
    public Item Item { get; private set; } = null!;

    public Guid? ProductVariantId { get; private set; }
    public ProductVariant? ProductVariant { get; private set; }

    public Guid? BatchId { get; private set; }
    public Batch? Batch { get; private set; }

    public Guid? SerialId { get; private set; }
    public Serial? Serial { get; private set; }

    public Guid StockStatusId { get; private set; }
    public StockStatus StockStatus { get; private set; } = null!;

    public Guid? ProductConditionId { get; private set; }
    public ProductCondition? ProductCondition { get; private set; }

    public Guid UomId { get; private set; }
    public Uom Uom { get; private set; } = null!;

    public decimal Quantity { get; private set; }
    public decimal AllocatedQuantity { get; private set; }

    public decimal AvailableQuantity => Math.Max(0, Quantity - AllocatedQuantity);
    public decimal OnHandQuantity => Quantity;
    public decimal ReservedQuantity => AllocatedQuantity;
    public string Status => StockStatus?.Code ?? "Available";

    public void AdjustQuantity(decimal delta)
    {
        Quantity += delta;
    }

    public void SetQuantity(decimal quantity)
    {
        Quantity = quantity;
    }

    public void Allocate(decimal quantity)
    {
        if (quantity < 0) throw new ArgumentOutOfRangeException(nameof(quantity), "Allocated quantity must be positive.");
        AllocatedQuantity += quantity;
    }

    public void Deallocate(decimal quantity)
    {
        if (quantity < 0) throw new ArgumentOutOfRangeException(nameof(quantity), "Deallocated quantity must be positive.");
        AllocatedQuantity = Math.Max(0, AllocatedQuantity - quantity);
    }

    public void ChangeStatus(Guid newStatusId)
    {
        if (newStatusId == Guid.Empty) throw new ArgumentException("Status is required.", nameof(newStatusId));
        StockStatusId = newStatusId;
    }
}
