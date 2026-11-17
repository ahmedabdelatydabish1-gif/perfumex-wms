using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Detailed stock movement record capturing inventory transitions between locations, warehouses, or statuses.
/// </summary>
public sealed class StockMovement : BaseEntity
{
    private StockMovement() { }

    public StockMovement(
        Guid transactionId,
        string type,
        Guid itemId,
        decimal quantity,
        Guid uomId,
        string? documentRef = null,
        Guid? brandId = null,
        Guid? productVariantId = null,
        Guid? batchId = null,
        Guid? serialId = null,
        string? packagingUnit = null,
        Guid? fromWarehouseId = null,
        Guid? toWarehouseId = null,
        Guid? fromLocationId = null,
        Guid? toLocationId = null,
        Guid? fromStockStatusId = null,
        Guid? toStockStatusId = null,
        Guid? fromProductConditionId = null,
        Guid? toProductConditionId = null,
        string? userId = null,
        DateTime? timestamp = null,
        string? reason = null,
        string? approvalRef = null,
        string? notes = null)
    {
        if (transactionId == Guid.Empty) throw new ArgumentException("Transaction is required.", nameof(transactionId));
        if (string.IsNullOrWhiteSpace(type)) throw new ArgumentException("Movement type is required.", nameof(type));
        if (itemId == Guid.Empty) throw new ArgumentException("Item is required.", nameof(itemId));
        if (uomId == Guid.Empty) throw new ArgumentException("UOM is required.", nameof(uomId));

        TransactionId = transactionId;
        Type = type.Trim();
        ItemId = itemId;
        Quantity = quantity;
        UomId = uomId;
        DocumentRef = documentRef?.Trim();
        BrandId = brandId;
        ProductVariantId = productVariantId;
        BatchId = batchId;
        SerialId = serialId;
        PackagingUnit = packagingUnit?.Trim();
        FromWarehouseId = fromWarehouseId;
        ToWarehouseId = toWarehouseId;
        FromLocationId = fromLocationId;
        ToLocationId = toLocationId;
        FromStockStatusId = fromStockStatusId;
        ToStockStatusId = toStockStatusId;
        FromProductConditionId = fromProductConditionId;
        ToProductConditionId = toProductConditionId;
        UserId = userId?.Trim();
        Timestamp = timestamp ?? DateTime.UtcNow;
        Reason = reason?.Trim();
        ApprovalRef = approvalRef?.Trim();
        Notes = notes?.Trim();
    }

    public Guid TransactionId { get; private set; }
    public StockTransaction Transaction { get; private set; } = null!;

    public string Type { get; private set; } = string.Empty;
    public string? DocumentRef { get; private set; }

    public Guid ItemId { get; private set; }
    public Item Item { get; private set; } = null!;

    public Guid? BrandId { get; private set; }
    public Brand? Brand { get; private set; }

    public Guid? ProductVariantId { get; private set; }
    public ProductVariant? ProductVariant { get; private set; }

    public Guid? BatchId { get; private set; }
    public Batch? Batch { get; private set; }

    public Guid? SerialId { get; private set; }
    public Serial? Serial { get; private set; }

    public string? PackagingUnit { get; private set; } // Pallet/Carton identifier or barcode
    public decimal Quantity { get; private set; }

    public Guid UomId { get; private set; }
    public Uom Uom { get; private set; } = null!;

    public Guid? FromWarehouseId { get; private set; }
    public Warehouse? FromWarehouse { get; private set; }

    public Guid? ToWarehouseId { get; private set; }
    public Warehouse? ToWarehouse { get; private set; }

    public Guid? FromLocationId { get; private set; }
    public Location? FromLocation { get; private set; }

    public Guid? ToLocationId { get; private set; }
    public Location? ToLocation { get; private set; }

    public Guid? FromStockStatusId { get; private set; }
    public StockStatus? FromStockStatus { get; private set; }

    public Guid? ToStockStatusId { get; private set; }
    public StockStatus? ToStockStatus { get; private set; }

    public Guid? FromProductConditionId { get; private set; }
    public ProductCondition? FromProductCondition { get; private set; }

    public Guid? ToProductConditionId { get; private set; }
    public ProductCondition? ToProductCondition { get; private set; }

    public string? UserId { get; private set; }
    public DateTime Timestamp { get; private set; }
    public string? Reason { get; private set; }
    public string? ApprovalRef { get; private set; }
    public string? Notes { get; private set; }
}
