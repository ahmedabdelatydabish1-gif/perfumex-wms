using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Outbound;

public enum PickingTaskStatus
{
    Pending = 1,
    InProgress = 2,
    Completed = 3,
    Cancelled = 4
}

public sealed class PickingTask : BaseEntity
{
    private readonly List<PickingLine> _lines = [];

    private PickingTask() { }

    public PickingTask(
        string taskNumber,
        Guid warehouseId,
        PickingMethod pickingMethod,
        Guid? waveId = null,
        Guid? salesOrderId = null,
        Guid? assignedUserId = null,
        Guid? stagingLocationId = null,
        string? zone = null,
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(taskNumber)) throw new ArgumentException("Task number is required.", nameof(taskNumber));
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse ID is required.", nameof(warehouseId));

        TaskNumber = taskNumber.Trim().ToUpperInvariant();
        WarehouseId = warehouseId;
        PickingMethod = pickingMethod;
        WaveId = waveId;
        SalesOrderId = salesOrderId;
        AssignedUserId = assignedUserId;
        StagingLocationId = stagingLocationId;
        Zone = zone;
        Status = PickingTaskStatus.Pending;
        Notes = notes;
    }

    public string TaskNumber { get; private set; } = string.Empty;
    public Guid WarehouseId { get; private set; }
    public Warehouse? Warehouse { get; private set; }
    public PickingMethod PickingMethod { get; private set; }
    public Guid? WaveId { get; private set; }
    public Wave? Wave { get; private set; }
    public Guid? SalesOrderId { get; private set; }
    public SalesOrder? SalesOrder { get; private set; }
    public Guid? AssignedUserId { get; private set; }
    public Guid? StagingLocationId { get; private set; }
    public Location? StagingLocation { get; private set; }
    public string? Zone { get; private set; }
    public PickingTaskStatus Status { get; private set; }
    public DateTimeOffset? StartedAt { get; private set; }
    public DateTimeOffset? CompletedAt { get; private set; }
    public decimal TotalRequestedQuantity { get; private set; }
    public decimal TotalPickedQuantity { get; private set; }
    public string? Notes { get; private set; }

    public IReadOnlyCollection<PickingLine> Lines => _lines.AsReadOnly();

    public PickingLine AddLine(
        Guid salesOrderLineId,
        Guid itemId,
        Guid fromLocationId,
        decimal requestedQuantity,
        int sequenceNumber,
        Guid? allocationId = null,
        Guid? productVariantId = null,
        Guid? batchId = null,
        string? toteBarcode = null)
    {
        var line = new PickingLine(
            Id,
            salesOrderLineId,
            itemId,
            fromLocationId,
            requestedQuantity,
            sequenceNumber,
            allocationId,
            productVariantId,
            batchId,
            toteBarcode);

        _lines.Add(line);
        TotalRequestedQuantity = _lines.Sum(l => l.RequestedQuantity);
        return line;
    }

    public void AssignTo(Guid userId)
    {
        AssignedUserId = userId;
    }

    public void Start()
    {
        Status = PickingTaskStatus.InProgress;
        StartedAt = DateTimeOffset.UtcNow;
    }

    public void Complete()
    {
        Status = PickingTaskStatus.Completed;
        CompletedAt = DateTimeOffset.UtcNow;
        TotalPickedQuantity = _lines.Sum(l => l.PickedQuantity);
    }

    public void Cancel()
    {
        Status = PickingTaskStatus.Cancelled;
    }
}

public sealed class PickingLine : BaseEntity
{
    private PickingLine() { }

    internal PickingLine(
        Guid pickingTaskId,
        Guid salesOrderLineId,
        Guid itemId,
        Guid fromLocationId,
        decimal requestedQuantity,
        int sequenceNumber,
        Guid? allocationId = null,
        Guid? productVariantId = null,
        Guid? batchId = null,
        string? toteBarcode = null)
    {
        PickingTaskId = pickingTaskId;
        SalesOrderLineId = salesOrderLineId;
        ItemId = itemId;
        FromLocationId = fromLocationId;
        RequestedQuantity = requestedQuantity;
        SequenceNumber = sequenceNumber;
        AllocationId = allocationId;
        ProductVariantId = productVariantId;
        BatchId = batchId;
        ToteBarcode = toteBarcode;
        Status = "Pending";
    }

    public Guid PickingTaskId { get; private set; }
    public PickingTask? PickingTask { get; private set; }
    public Guid SalesOrderLineId { get; private set; }
    public SalesOrderLine? SalesOrderLine { get; private set; }
    public Guid? AllocationId { get; private set; }
    public Allocation? Allocation { get; private set; }
    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }
    public Guid? ProductVariantId { get; private set; }
    public ProductVariant? ProductVariant { get; private set; }
    public Guid? BatchId { get; private set; }
    public Batch? Batch { get; private set; }
    public Guid FromLocationId { get; private set; }
    public Location? FromLocation { get; private set; }
    public decimal RequestedQuantity { get; private set; }
    public decimal PickedQuantity { get; private set; }
    public int SequenceNumber { get; private set; }
    public string? ToteBarcode { get; private set; }
    public string Status { get; private set; }
    public DateTimeOffset? PickedAt { get; private set; }

    public void RecordPick(decimal qty)
    {
        PickedQuantity = qty;
        Status = qty >= RequestedQuantity ? "Picked" : "ShortPicked";
        PickedAt = DateTimeOffset.UtcNow;
    }

    public void Skip()
    {
        Status = "Skipped";
    }
}

public sealed class PickPathRule : BaseEntity, IWarehouseScoped
{
    private PickPathRule() { }

    public PickPathRule(
        Guid warehouseId,
        Guid companyId,
        string zoneOrder,
        string aisleDirection = "Ascending",
        string rackSequence = "Ascending",
        string binSequence = "BottomUp",
        bool isActive = true)
    {
        WarehouseId = warehouseId;
        CompanyId = companyId;
        ZoneOrder = zoneOrder;
        AisleDirection = aisleDirection;
        RackSequence = rackSequence;
        BinSequence = binSequence;
        IsActive = isActive;
    }

    public Guid WarehouseId { get; private set; }
    public Guid CompanyId { get; private set; }
    public string ZoneOrder { get; private set; }
    public string AisleDirection { get; private set; }
    public string RackSequence { get; private set; }
    public string BinSequence { get; private set; }
    public bool IsActive { get; private set; }
}

public sealed class ShortPickRecord : BaseEntity
{
    private ShortPickRecord() { }

    public ShortPickRecord(
        Guid pickingLineId,
        Guid itemId,
        decimal requestedQuantity,
        decimal pickedQuantity,
        string reason,
        bool alternateStockFound = false,
        string actionTaken = "Backordered",
        string? notes = null)
    {
        PickingLineId = pickingLineId;
        ItemId = itemId;
        RequestedQuantity = requestedQuantity;
        PickedQuantity = pickedQuantity;
        ShortQuantity = requestedQuantity - pickedQuantity;
        Reason = reason;
        AlternateStockFound = alternateStockFound;
        ActionTaken = actionTaken;
        Notes = notes;
    }

    public Guid PickingLineId { get; private set; }
    public PickingLine? PickingLine { get; private set; }
    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }
    public decimal RequestedQuantity { get; private set; }
    public decimal PickedQuantity { get; private set; }
    public decimal ShortQuantity { get; private set; }
    public string Reason { get; private set; }
    public bool AlternateStockFound { get; private set; }
    public string ActionTaken { get; private set; }
    public string? Notes { get; private set; }
}
