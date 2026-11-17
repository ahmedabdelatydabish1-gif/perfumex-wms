using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Immutable, append-only ledger entry recording every quantity delta (+/-), before/after balances, and traceability metadata.
/// Modification and deletion are prohibited by design.
/// </summary>
public sealed class StockLedger : BaseEntity
{
    private StockLedger() { }

    public StockLedger(
        Guid transactionId,
        string transactionType,
        Guid warehouseId,
        Guid locationId,
        Guid itemId,
        Guid stockStatusId,
        Guid uomId,
        decimal quantityDelta,
        decimal balanceBefore,
        decimal balanceAfter,
        Guid? movementId = null,
        string? documentRef = null,
        Guid? brandId = null,
        Guid? productVariantId = null,
        Guid? batchId = null,
        Guid? serialId = null,
        Guid? productConditionId = null,
        string? packagingUnit = null,
        string? userId = null,
        DateTime? timestamp = null,
        string? reason = null,
        string? approvalRef = null,
        bool isReversal = false,
        Guid? reversedLedgerId = null,
        string? notes = null)
    {
        if (transactionId == Guid.Empty) throw new ArgumentException("Transaction is required.", nameof(transactionId));
        if (string.IsNullOrWhiteSpace(transactionType)) throw new ArgumentException("Transaction type is required.", nameof(transactionType));
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse is required.", nameof(warehouseId));
        if (locationId == Guid.Empty) throw new ArgumentException("Location is required.", nameof(locationId));
        if (itemId == Guid.Empty) throw new ArgumentException("Item is required.", nameof(itemId));
        if (stockStatusId == Guid.Empty) throw new ArgumentException("Stock status is required.", nameof(stockStatusId));
        if (uomId == Guid.Empty) throw new ArgumentException("UOM is required.", nameof(uomId));

        TransactionId = transactionId;
        TransactionType = transactionType.Trim();
        WarehouseId = warehouseId;
        LocationId = locationId;
        ItemId = itemId;
        StockStatusId = stockStatusId;
        UomId = uomId;
        QuantityDelta = quantityDelta;
        BalanceBefore = balanceBefore;
        BalanceAfter = balanceAfter;
        MovementId = movementId;
        DocumentRef = documentRef?.Trim();
        BrandId = brandId;
        ProductVariantId = productVariantId;
        BatchId = batchId;
        SerialId = serialId;
        ProductConditionId = productConditionId;
        PackagingUnit = packagingUnit?.Trim();
        UserId = userId?.Trim();
        Timestamp = timestamp ?? DateTime.UtcNow;
        Reason = reason?.Trim();
        ApprovalRef = approvalRef?.Trim();
        IsReversal = isReversal;
        ReversedLedgerId = reversedLedgerId;
        Notes = notes?.Trim();
    }

    public Guid TransactionId { get; private set; }
    public StockTransaction Transaction { get; private set; } = null!;

    public Guid? MovementId { get; private set; }
    public StockMovement? Movement { get; private set; }

    public string TransactionType { get; private set; } = string.Empty;
    public string? DocumentRef { get; private set; }

    public Guid ItemId { get; private set; }
    public Item Item { get; private set; } = null!;

    public Guid? BrandId { get; private set; }
    public Brand? Brand { get; private set; }

    public Guid? ProductVariantId { get; private set; }
    public ProductVariant? ProductVariant { get; private set; }

    public Guid WarehouseId { get; private set; }
    public Warehouse Warehouse { get; private set; } = null!;

    public Guid LocationId { get; private set; }
    public Location Location { get; private set; } = null!;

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

    public string? PackagingUnit { get; private set; }

    public decimal QuantityDelta { get; private set; }
    public decimal BalanceBefore { get; private set; }
    public decimal BalanceAfter { get; private set; }

    public DateTime Timestamp { get; private set; }
    public string? UserId { get; private set; }
    public string? Reason { get; private set; }
    public string? ApprovalRef { get; private set; }

    public bool IsReversal { get; private set; }
    public Guid? ReversedLedgerId { get; private set; }
    public StockLedger? ReversedLedger { get; private set; }

    public string? Notes { get; private set; }
}
