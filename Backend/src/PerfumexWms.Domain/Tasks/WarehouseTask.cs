using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Tasks;

public enum TaskType
{
    Receiving = 1,
    QC = 2,
    Putaway = 3,
    Replenishment = 4,
    Picking = 5,
    Packing = 6,
    Transfer = 7,
    CycleCount = 8,
    CrossDock = 9,
    Decanting = 10,
    Kitting = 11
}

public enum TaskStatus
{
    Pending = 1,
    Assigned = 2,
    Accepted = 3,
    InProgress = 4,
    Completed = 5,
    Failed = 6,
    Cancelled = 7,
    Exception = 8,
    Blocked = 9
}

public enum TaskPriority
{
    Low = 1,
    Normal = 2,
    High = 3,
    Critical = 4
}

public class WarehouseTask : BaseEntity
{
    public string TaskNumber { get; private set; } = string.Empty;
    public Guid WarehouseId { get; private set; }
    public Guid? ZoneId { get; private set; }
    public TaskType Type { get; private set; }
    public TaskStatus Status { get; private set; } = TaskStatus.Pending;
    public TaskPriority Priority { get; private set; } = TaskPriority.Normal;

    public Guid? SourceLocationId { get; private set; }
    public Guid? DestinationLocationId { get; private set; }
    public Guid? ItemId { get; private set; }
    public Guid? ProductVariantId { get; private set; }
    public Guid? BatchId { get; private set; }
    public Guid? SerialId { get; private set; }
    public Guid? PackagingUnitId { get; private set; }
    public decimal Quantity { get; private set; }
    public Guid? UomId { get; private set; }

    public string? SourceDocumentType { get; private set; } // GRN, QCInspection, SalesOrder, ReplenishmentOrder, etc.
    public Guid? SourceDocumentId { get; private set; }
    public Guid? SourceDocumentLineId { get; private set; }

    public Guid? AssignedUserId { get; private set; }
    public DateTime? AssignedAt { get; private set; }
    public DateTime? AcceptedAt { get; private set; }
    public DateTime? StartedAt { get; private set; }
    public DateTime? CompletedAt { get; private set; }
    public string? FailureReason { get; private set; }
    public string? Notes { get; private set; }
    public byte[] RowVersion { get; private set; } = [];

    public ICollection<TaskAssignment> Assignments { get; private set; } = new List<TaskAssignment>();
    public ICollection<TaskDependency> Prerequisites { get; private set; } = new List<TaskDependency>();
    public ICollection<TaskDependency> Dependents { get; private set; } = new List<TaskDependency>();

    private WarehouseTask() { }

    public WarehouseTask(
        string taskNumber,
        Guid warehouseId,
        TaskType type,
        TaskPriority priority = TaskPriority.Normal,
        Guid? zoneId = null,
        Guid? sourceLocationId = null,
        Guid? destinationLocationId = null,
        Guid? itemId = null,
        decimal quantity = 0,
        Guid? uomId = null,
        string? sourceDocumentType = null,
        Guid? sourceDocumentId = null)
    {
        TaskNumber = taskNumber;
        WarehouseId = warehouseId;
        Type = type;
        Priority = priority;
        ZoneId = zoneId;
        SourceLocationId = sourceLocationId;
        DestinationLocationId = destinationLocationId;
        ItemId = itemId;
        Quantity = quantity;
        UomId = uomId;
        SourceDocumentType = sourceDocumentType;
        SourceDocumentId = sourceDocumentId;
        Status = TaskStatus.Pending;
    }

    public void AssignTo(Guid userId, string? reason = null)
    {
        AssignedUserId = userId;
        AssignedAt = DateTime.UtcNow;
        Status = TaskStatus.Assigned;
        Assignments.Add(new TaskAssignment(Id, userId, reason));
    }

    public void Accept()
    {
        AcceptedAt = DateTime.UtcNow;
        Status = TaskStatus.Accepted;
    }

    public void Start()
    {
        StartedAt = DateTime.UtcNow;
        Status = TaskStatus.InProgress;
    }

    public void Pause(string? reason = null)
    {
        Notes = reason;
        Status = TaskStatus.Assigned; // paused returns to assigned/standby
    }

    public void Complete()
    {
        CompletedAt = DateTime.UtcNow;
        Status = TaskStatus.Completed;
    }

    public void Fail(string reason)
    {
        FailureReason = reason;
        Status = TaskStatus.Failed;
    }

    public void MarkBlocked()
    {
        Status = TaskStatus.Blocked;
    }

    public void Unblock()
    {
        if (Status == TaskStatus.Blocked)
            Status = AssignedUserId.HasValue ? TaskStatus.Assigned : TaskStatus.Pending;
    }

    public void Cancel(string reason)
    {
        Notes = reason;
        Status = TaskStatus.Cancelled;
    }
}

public class TaskAssignment : BaseEntity
{
    public Guid TaskId { get; private set; }
    public Guid UserId { get; private set; }
    public DateTime AssignedAt { get; private set; } = DateTime.UtcNow;
    public DateTime? AcceptedAt { get; private set; }
    public DateTime? UnassignedAt { get; private set; }
    public string? Reason { get; private set; }

    private TaskAssignment() { }

    public TaskAssignment(Guid taskId, Guid userId, string? reason = null)
    {
        TaskId = taskId;
        UserId = userId;
        Reason = reason;
        AssignedAt = DateTime.UtcNow;
    }

    public void MarkAccepted() => AcceptedAt = DateTime.UtcNow;
    public void MarkUnassigned(string reason)
    {
        UnassignedAt = DateTime.UtcNow;
        Reason = reason;
    }
}

public class TaskQueue : BaseEntity
{
    public Guid WarehouseId { get; private set; }
    public Guid? ZoneId { get; private set; }
    public TaskType TaskType { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public int PriorityWeight { get; private set; } = 100;
    public bool IsActive { get; private set; } = true;

    private TaskQueue() { }

    public TaskQueue(Guid warehouseId, TaskType taskType, string name, Guid? zoneId = null, int priorityWeight = 100)
    {
        WarehouseId = warehouseId;
        TaskType = taskType;
        Name = name;
        ZoneId = zoneId;
        PriorityWeight = priorityWeight;
        IsActive = true;
    }
}

public class TaskDependency : BaseEntity
{
    public Guid DependentTaskId { get; private set; }
    public Guid PrerequisiteTaskId { get; private set; }
    public string DependencyType { get; private set; } = "MustCompleteBefore";
    public bool IsSatisfied { get; private set; }
    public DateTime? SatisfiedAt { get; private set; }

    private TaskDependency() { }

    public TaskDependency(Guid dependentTaskId, Guid prerequisiteTaskId, string dependencyType = "MustCompleteBefore")
    {
        DependentTaskId = dependentTaskId;
        PrerequisiteTaskId = prerequisiteTaskId;
        DependencyType = dependencyType;
        IsSatisfied = false;
    }

    public void MarkSatisfied()
    {
        IsSatisfied = true;
        SatisfiedAt = DateTime.UtcNow;
    }
}
