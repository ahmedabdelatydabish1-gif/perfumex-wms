using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Controlled Stock Status Change workflow (P7-16).
/// Captures mandatory reason, optional approval requirement, and execution audit.
/// </summary>
public sealed class StockStatusChangeRequest : BaseEntity
{
    private StockStatusChangeRequest() { }

    public StockStatusChangeRequest(
        Guid stockBalanceId,
        Guid itemId,
        Guid warehouseId,
        Guid locationId,
        Guid fromStockStatusId,
        Guid toStockStatusId,
        decimal quantity,
        string reason,
        Guid? batchId = null,
        Guid? serialId = null,
        bool requiresApproval = false,
        string? requestedBy = null,
        string? notes = null)
    {
        if (stockBalanceId == Guid.Empty) throw new ArgumentException("Stock balance is required.", nameof(stockBalanceId));
        if (itemId == Guid.Empty) throw new ArgumentException("Item is required.", nameof(itemId));
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse is required.", nameof(warehouseId));
        if (locationId == Guid.Empty) throw new ArgumentException("Location is required.", nameof(locationId));
        if (fromStockStatusId == Guid.Empty) throw new ArgumentException("From status is required.", nameof(fromStockStatusId));
        if (toStockStatusId == Guid.Empty) throw new ArgumentException("To status is required.", nameof(toStockStatusId));
        if (string.IsNullOrWhiteSpace(reason)) throw new ArgumentException("Reason is mandatory for stock status changes.", nameof(reason));
        if (quantity <= 0) throw new ArgumentOutOfRangeException(nameof(quantity), "Quantity must be positive.");

        StockBalanceId = stockBalanceId;
        ItemId = itemId;
        WarehouseId = warehouseId;
        LocationId = locationId;
        FromStockStatusId = fromStockStatusId;
        ToStockStatusId = toStockStatusId;
        Quantity = quantity;
        Reason = reason.Trim();
        BatchId = batchId;
        SerialId = serialId;
        RequiresApproval = requiresApproval;
        ApprovalStatus = requiresApproval ? "Pending" : "Approved";
        RequestedBy = requestedBy?.Trim();
        RequestedAt = DateTime.UtcNow;
        Notes = notes?.Trim();
    }

    public Guid StockBalanceId { get; private set; }
    public StockBalance StockBalance { get; private set; } = null!;

    public Guid ItemId { get; private set; }
    public Item Item { get; private set; } = null!;

    public Guid WarehouseId { get; private set; }
    public Warehouse Warehouse { get; private set; } = null!;

    public Guid LocationId { get; private set; }
    public Location Location { get; private set; } = null!;

    public Guid? BatchId { get; private set; }
    public Batch? Batch { get; private set; }

    public Guid? SerialId { get; private set; }
    public Serial? Serial { get; private set; }

    public Guid FromStockStatusId { get; private set; }
    public StockStatus FromStockStatus { get; private set; } = null!;

    public Guid ToStockStatusId { get; private set; }
    public StockStatus ToStockStatus { get; private set; } = null!;

    public decimal Quantity { get; private set; }
    public string Reason { get; private set; } = string.Empty;

    public bool RequiresApproval { get; private set; }
    public string ApprovalStatus { get; private set; } = "Pending"; // Pending, Approved, Rejected, Executed
    public string? RequestedBy { get; private set; }
    public DateTime RequestedAt { get; private set; }
    public string? ApprovedBy { get; private set; }
    public DateTime? ApprovedAt { get; private set; }
    public string? RejectionReason { get; private set; }
    public string? Notes { get; private set; }

    public void Approve(string approverUserId)
    {
        ApprovalStatus = "Approved";
        ApprovedBy = approverUserId.Trim();
        ApprovedAt = DateTime.UtcNow;
    }

    public void Reject(string approverUserId, string rejectionReason)
    {
        ApprovalStatus = "Rejected";
        ApprovedBy = approverUserId.Trim();
        ApprovedAt = DateTime.UtcNow;
        RejectionReason = rejectionReason.Trim();
    }

    public void MarkExecuted()
    {
        ApprovalStatus = "Executed";
    }
}
