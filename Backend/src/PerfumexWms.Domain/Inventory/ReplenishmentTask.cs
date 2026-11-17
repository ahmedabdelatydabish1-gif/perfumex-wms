using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Operational replenishment movement task executed by warehouse staff via scan validation (P7-34).
/// </summary>
public sealed class ReplenishmentTask : BaseEntity
{
    private ReplenishmentTask() { }

    public ReplenishmentTask(
        string taskNumber,
        Guid warehouseId,
        Guid sourceLocationId,
        Guid destinationLocationId,
        Guid itemId,
        Guid uomId,
        decimal requestedQuantity,
        string strategy = "MinMax",
        Guid? ruleId = null,
        Guid? productVariantId = null,
        Guid? batchId = null,
        Guid? packagingUnitId = null,
        int priority = 1,
        string status = "Pending",
        string? assignedToUserId = null,
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(taskNumber)) throw new ArgumentException("Task number is required.", nameof(taskNumber));
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse is required.", nameof(warehouseId));
        if (sourceLocationId == Guid.Empty) throw new ArgumentException("Source location is required.", nameof(sourceLocationId));
        if (destinationLocationId == Guid.Empty) throw new ArgumentException("Destination location is required.", nameof(destinationLocationId));
        if (itemId == Guid.Empty) throw new ArgumentException("Item is required.", nameof(itemId));
        if (uomId == Guid.Empty) throw new ArgumentException("UOM is required.", nameof(uomId));

        TaskNumber = taskNumber.Trim();
        WarehouseId = warehouseId;
        SourceLocationId = sourceLocationId;
        DestinationLocationId = destinationLocationId;
        ItemId = itemId;
        UomId = uomId;
        RequestedQuantity = requestedQuantity;
        Strategy = strategy.Trim();
        RuleId = ruleId;
        ProductVariantId = productVariantId;
        BatchId = batchId;
        PackagingUnitId = packagingUnitId;
        Priority = priority;
        Status = string.IsNullOrWhiteSpace(status) ? "Pending" : status.Trim();
        AssignedToUserId = assignedToUserId?.Trim();
        Notes = notes?.Trim();
    }

    public string TaskNumber { get; private set; } = string.Empty;
    public Guid? RuleId { get; private set; }
    public ReplenishmentRule? Rule { get; private set; }

    public string Strategy { get; private set; } = "MinMax";

    public Guid WarehouseId { get; private set; }
    public Warehouse Warehouse { get; private set; } = null!;

    public Guid SourceLocationId { get; private set; }
    public Location SourceLocation { get; private set; } = null!;

    public Guid DestinationLocationId { get; private set; }
    public Location DestinationLocation { get; private set; } = null!;

    public Guid ItemId { get; private set; }
    public Item Item { get; private set; } = null!;

    public Guid? ProductVariantId { get; private set; }
    public ProductVariant? ProductVariant { get; private set; }

    public Guid? BatchId { get; private set; }
    public Batch? Batch { get; private set; }

    public Guid? PackagingUnitId { get; private set; }
    public PackagingUnit? PackagingUnit { get; private set; }

    public decimal RequestedQuantity { get; private set; }
    public decimal CompletedQuantity { get; private set; }

    public Guid UomId { get; private set; }
    public Uom Uom { get; private set; } = null!;

    public string Status { get; private set; } = "Pending"; // Pending, Assigned, InProgress, Completed, Cancelled
    public int Priority { get; private set; } = 1;
    public string? AssignedToUserId { get; private set; }
    public DateTime? CompletedAt { get; private set; }
    public string? Notes { get; private set; }

    public void Assign(string userId)
    {
        AssignedToUserId = userId.Trim();
        Status = "Assigned";
    }

    public void Start()
    {
        Status = "InProgress";
    }

    public void Complete(decimal completedQty, string? notes = null)
    {
        CompletedQuantity = completedQty;
        Status = "Completed";
        CompletedAt = DateTime.UtcNow;
        if (!string.IsNullOrWhiteSpace(notes))
        {
            Notes = string.IsNullOrWhiteSpace(Notes) ? notes.Trim() : $"{Notes} | {notes.Trim()}";
        }
    }

    public void Cancel(string reason)
    {
        Status = "Cancelled";
        Notes = string.IsNullOrWhiteSpace(Notes) ? $"Cancelled: {reason.Trim()}" : $"{Notes} | Cancelled: {reason.Trim()}";
    }
}
