using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Outbound;

public enum AllocationStrategy
{
    FIFO = 1,
    FEFO = 2,
    FixedLocation = 3,
    BatchSpecific = 4,
    SerialSpecific = 5,
    Manual = 6
}

public enum AllocationStatus
{
    Allocated = 1,
    Picked = 2,
    Cancelled = 3
}

public sealed class Allocation : BaseEntity
{
    private Allocation() { }

    public Allocation(
        Guid salesOrderId,
        Guid salesOrderLineId,
        Guid warehouseId,
        Guid locationId,
        Guid itemId,
        decimal allocatedQuantity,
        AllocationStrategy strategyUsed,
        Guid? productVariantId = null,
        Guid? batchId = null,
        Guid? serialId = null,
        DateTimeOffset? reservedUntil = null,
        string? notes = null)
    {
        if (salesOrderId == Guid.Empty) throw new ArgumentException("Sales Order ID is required.", nameof(salesOrderId));
        if (salesOrderLineId == Guid.Empty) throw new ArgumentException("Sales Order Line ID is required.", nameof(salesOrderLineId));
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse ID is required.", nameof(warehouseId));
        if (locationId == Guid.Empty) throw new ArgumentException("Location ID is required.", nameof(locationId));
        if (itemId == Guid.Empty) throw new ArgumentException("Item ID is required.", nameof(itemId));
        if (allocatedQuantity <= 0) throw new ArgumentException("Allocated quantity must be greater than zero.", nameof(allocatedQuantity));

        SalesOrderId = salesOrderId;
        SalesOrderLineId = salesOrderLineId;
        WarehouseId = warehouseId;
        LocationId = locationId;
        ItemId = itemId;
        AllocatedQuantity = allocatedQuantity;
        StrategyUsed = strategyUsed;
        ProductVariantId = productVariantId;
        BatchId = batchId;
        SerialId = serialId;
        Status = AllocationStatus.Allocated;
        ReservedUntil = reservedUntil;
        Notes = notes;
    }

    public Guid SalesOrderId { get; private set; }
    public SalesOrder? SalesOrder { get; private set; }
    public Guid SalesOrderLineId { get; private set; }
    public SalesOrderLine? SalesOrderLine { get; private set; }
    public Guid WarehouseId { get; private set; }
    public Warehouse? Warehouse { get; private set; }
    public Guid LocationId { get; private set; }
    public Location? Location { get; private set; }
    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }
    public Guid? ProductVariantId { get; private set; }
    public ProductVariant? ProductVariant { get; private set; }
    public Guid? BatchId { get; private set; }
    public Batch? Batch { get; private set; }
    public Guid? SerialId { get; private set; }
    public Serial? Serial { get; private set; }
    public decimal AllocatedQuantity { get; private set; }
    public AllocationStatus Status { get; private set; }
    public AllocationStrategy StrategyUsed { get; private set; }
    public DateTimeOffset? ReservedUntil { get; private set; }
    public string? Notes { get; private set; }

    public void MarkPicked()
    {
        Status = AllocationStatus.Picked;
    }

    public void Cancel(string reason)
    {
        Status = AllocationStatus.Cancelled;
        Notes = string.IsNullOrWhiteSpace(Notes) ? $"Cancelled: {reason}" : $"{Notes} | Cancelled: {reason}";
    }

    public void OverrideBatch(Guid newBatchId, string reason)
    {
        BatchId = newBatchId;
        StrategyUsed = AllocationStrategy.Manual;
        Notes = string.IsNullOrWhiteSpace(Notes) ? $"Manual Override: {reason}" : $"{Notes} | Manual Override: {reason}";
    }
}

public enum ReservationStatus
{
    Active = 1,
    Expired = 2,
    Cancelled = 3,
    Fulfilled = 4
}

public sealed class Reservation : BaseEntity
{
    private Reservation() { }

    public Reservation(
        Guid salesOrderId,
        Guid warehouseId,
        Guid itemId,
        decimal quantity,
        DateTimeOffset reservedUntil,
        Guid? salesOrderLineId = null,
        Guid? batchId = null,
        int priority = 1,
        string? notes = null)
    {
        if (salesOrderId == Guid.Empty) throw new ArgumentException("Sales Order ID is required.", nameof(salesOrderId));
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse ID is required.", nameof(warehouseId));
        if (itemId == Guid.Empty) throw new ArgumentException("Item ID is required.", nameof(itemId));
        if (quantity <= 0) throw new ArgumentException("Quantity must be greater than zero.", nameof(quantity));

        SalesOrderId = salesOrderId;
        WarehouseId = warehouseId;
        ItemId = itemId;
        Quantity = quantity;
        ReservedUntil = reservedUntil;
        SalesOrderLineId = salesOrderLineId;
        BatchId = batchId;
        Priority = priority;
        Status = ReservationStatus.Active;
        Notes = notes;
    }

    public Guid SalesOrderId { get; private set; }
    public SalesOrder? SalesOrder { get; private set; }
    public Guid? SalesOrderLineId { get; private set; }
    public Guid WarehouseId { get; private set; }
    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }
    public Guid? BatchId { get; private set; }
    public Batch? Batch { get; private set; }
    public decimal Quantity { get; private set; }
    public DateTimeOffset ReservedUntil { get; private set; }
    public int Priority { get; private set; }
    public ReservationStatus Status { get; private set; }
    public string? CancellationReason { get; private set; }
    public string? Notes { get; private set; }

    public void Cancel(string reason)
    {
        Status = ReservationStatus.Cancelled;
        CancellationReason = reason;
    }

    public void Expire()
    {
        Status = ReservationStatus.Expired;
    }

    public void Fulfill()
    {
        Status = ReservationStatus.Fulfilled;
    }
}

public sealed class ReservationPolicy : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    private ReservationPolicy() { }

    public ReservationPolicy(
        Guid companyId,
        Guid warehouseId,
        int defaultHoldDurationMinutes = 1440,
        int autoExpireAfterMinutes = 2880,
        bool requireApprovalForCancellation = false,
        string competingOrderPriorityRule = "HighPriorityPreempts",
        bool isActive = true)
    {
        CompanyId = companyId;
        WarehouseId = warehouseId;
        DefaultHoldDurationMinutes = defaultHoldDurationMinutes;
        AutoExpireAfterMinutes = autoExpireAfterMinutes;
        RequireApprovalForCancellation = requireApprovalForCancellation;
        CompetingOrderPriorityRule = competingOrderPriorityRule;
        IsActive = isActive;
    }

    public Guid CompanyId { get; private set; }
    public Guid WarehouseId { get; private set; }
    public int DefaultHoldDurationMinutes { get; private set; }
    public int AutoExpireAfterMinutes { get; private set; }
    public bool RequireApprovalForCancellation { get; private set; }
    public string CompetingOrderPriorityRule { get; private set; }
    public bool IsActive { get; private set; }
}

public sealed class AllocationRule : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    private AllocationRule() { }

    public AllocationRule(
        Guid companyId,
        Guid warehouseId,
        AllocationStrategy defaultStrategy = AllocationStrategy.FEFO,
        bool allowPartial = true,
        bool enforceMinShelfLife = true,
        Guid? itemId = null,
        Guid? customerId = null,
        bool isActive = true)
    {
        CompanyId = companyId;
        WarehouseId = warehouseId;
        DefaultStrategy = defaultStrategy;
        AllowPartial = allowPartial;
        EnforceMinShelfLife = enforceMinShelfLife;
        ItemId = itemId;
        CustomerId = customerId;
        IsActive = isActive;
    }

    public Guid CompanyId { get; private set; }
    public Guid WarehouseId { get; private set; }
    public AllocationStrategy DefaultStrategy { get; private set; }
    public bool AllowPartial { get; private set; }
    public bool EnforceMinShelfLife { get; private set; }
    public Guid? ItemId { get; private set; }
    public Guid? CustomerId { get; private set; }
    public bool IsActive { get; private set; }
}
