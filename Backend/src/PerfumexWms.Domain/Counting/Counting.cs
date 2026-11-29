using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Counting;

public enum CycleCountScopeType { VelocityAbc, Zone, Category, Random, Manual }
public enum CycleCountStatus { Scheduled, InProgress, ReviewPending, Completed, Cancelled }
public enum CountLineStatus { Pending, Counted, RecountRequested, Accepted }

public class CycleCount : BaseEntity
{
    public string CountNumber { get; set; } = string.Empty;
    public Guid WarehouseId { get; set; }
    public PerfumexWms.Domain.Warehouses.Warehouse? Warehouse { get; set; }
    public int TotalItemsCounted => Lines.Count(l => l.CountedQuantity.HasValue);
    public int VarianceCount => Lines.Count(l => l.Variance.HasValue && l.Variance.Value != 0);
    public CycleCountScopeType ScopeType { get; set; }
    public CycleCountStatus Status { get; set; } = CycleCountStatus.Scheduled;
    public bool IsBlindCount { get; set; } = true;
    public decimal VarianceThresholdPercent { get; set; } = 5.0m;
    public DateTime ScheduledDate { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }
    /// <summary>The adjustment made from this count's differences (tasks20 T131); it waits for another person's approval.</summary>
    public Guid? StockAdjustmentId { get; set; }
    public ICollection<CycleCountLine> Lines { get; set; } = new List<CycleCountLine>();
}

public class CycleCountLine : BaseEntity
{
    public Guid CycleCountId { get; set; }
    public Guid LocationId { get; set; }
    public Guid ItemId { get; set; }
    public Guid? BatchId { get; set; }
    public decimal SystemQuantity { get; set; }
    public decimal? CountedQuantity { get; set; }
    public decimal? Variance { get; set; }
    public bool RecountTriggered { get; set; }
    public CountLineStatus Status { get; set; } = CountLineStatus.Pending;
    public ICollection<RecountRecord> Recounts { get; set; } = new List<RecountRecord>();
}

public class CountPolicy : BaseEntity
{
    public Guid WarehouseId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string AbcClass { get; set; } = "A"; // A, B, C
    public int FrequencyDays { get; set; } = 30;
    public decimal RecountTolerancePercent { get; set; } = 2.0m;
    public decimal HighValueThreshold { get; set; } = 1000m;
    public bool BlindCountRequired { get; set; } = true;
}

public class RecountRecord : BaseEntity
{
    public Guid CycleCountLineId { get; set; }
    public int AttemptNumber { get; set; }
    public decimal CountedQuantity { get; set; }
    public Guid CounterUserId { get; set; }
    public DateTime CountedAt { get; set; } = DateTime.UtcNow;
    public string? Reason { get; set; }
}

public class VarianceInvestigation : BaseEntity
{
    public Guid CycleCountLineId { get; set; }
    public Guid? StockAdjustmentId { get; set; }
    public string DiscrepancyReason { get; set; } = string.Empty;
    public string RootCause { get; set; } = string.Empty;
    public Guid InvestigatedByUserId { get; set; }
    public int MovementsDuringWindowCount { get; set; }
    public string Status { get; set; } = "Open"; // Open, InInvestigation, Resolved, WrittenOff
}

public class PhysicalInventorySession : BaseEntity
{
    public string SessionNumber { get; set; } = string.Empty;
    public Guid WarehouseId { get; set; }
    public DateTime StartDate { get; set; } = DateTime.UtcNow;
    public DateTime? EndDate { get; set; }
    public bool FreezeMovements { get; set; } = true;
    public string Status { get; set; } = "Planned"; // Planned, Active, Reconciliation, Finalized
}
