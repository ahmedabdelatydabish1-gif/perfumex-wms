using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Counting;

public enum StockAdjustmentStatus { Draft, PendingApproval, Approved, Rejected, Posted }

public class StockAdjustment : BaseEntity
{
    public string AdjustmentNumber { get; set; } = string.Empty;
    public Guid WarehouseId { get; set; }
    public string ReasonCode { get; set; } = string.Empty; // Damaged, CycleCountVariance, Expiry, Theft, FoundStock
    public StockAdjustmentStatus Status { get; set; } = StockAdjustmentStatus.Draft;
    public Guid RequestedByUserId { get; set; }
    public Guid? ApprovedByUserId { get; set; }
    public decimal TotalValueDiscrepancy { get; set; }
    /// <summary>The count it came from, when it came from one (tasks20 T131).</summary>
    public Guid? CycleCountId { get; set; }
    public string? RejectionReason { get; set; }
    public DateTime? DecidedAt { get; set; }
    public ICollection<StockAdjustmentLine> Lines { get; set; } = new List<StockAdjustmentLine>();
}

public class StockAdjustmentLine : BaseEntity
{
    public Guid StockAdjustmentId { get; set; }
    public Guid ItemId { get; set; }
    public Guid LocationId { get; set; }
    public Guid? BatchId { get; set; }
    public decimal QuantityDelta { get; set; } // + or -
    public decimal PreviousQuantity { get; set; }
    public decimal NewQuantity { get; set; }
    public decimal UnitCost { get; set; }
}
