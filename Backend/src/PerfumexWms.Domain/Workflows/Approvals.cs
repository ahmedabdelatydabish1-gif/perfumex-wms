using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Workflows;

public enum ApprovalStatus { Pending, Approved, Rejected, Escalated }
public enum ApprovalType { Single, Sequential, Parallel, MultiLevel }

public class ApprovalRequest : BaseEntity
{
    public string RequestNumber { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty; // StockAdjustment, WriteOff, SupplierReturn, Recall, etc.
    public Guid EntityId { get; set; }
    public Guid RequesterUserId { get; set; }
    public ApprovalStatus Status { get; set; } = ApprovalStatus.Pending;
    public ApprovalType ApprovalType { get; set; } = ApprovalType.Single;
    public int CurrentLevel { get; set; } = 1;
    public int RequiredLevels { get; set; } = 1;
    public int SlaHours { get; set; } = 24;
    public DateTime DueDate { get; set; } = DateTime.UtcNow.AddHours(24);
    public ICollection<ApprovalAction> Actions { get; set; } = new List<ApprovalAction>();
}

public class ApprovalAction : BaseEntity
{
    public Guid ApprovalRequestId { get; set; }
    public Guid ApproverUserId { get; set; }
    public int Level { get; set; } = 1;
    public ApprovalStatus Decision { get; set; }
    public string? Notes { get; set; }
    public DateTime DecidedAt { get; set; } = DateTime.UtcNow;
}

public class ApprovalRule : BaseEntity
{
    public string EntityType { get; set; } = string.Empty;
    public decimal MinimumAmount { get; set; }
    public bool RequiresSupervisor { get; set; } = true;
    public int SlaHours { get; set; } = 24;
    public string EscalationRole { get; set; } = "WarehouseManager";
}
