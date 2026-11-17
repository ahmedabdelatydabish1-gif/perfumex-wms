using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Labor;

public class EmployeeWarehouseAssignment : BaseEntity
{
    public Guid UserId { get; set; }
    public Guid WarehouseId { get; set; }
    public Guid? PrimaryZoneId { get; set; }
    public string SkillLevel { get; set; } = "Standard";
    public bool IsActive { get; set; } = true;
}

public class Shift : BaseEntity
{
    public Guid WarehouseId { get; set; }
    public string Name { get; set; } = string.Empty;
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
    public int GracePeriodMinutes { get; set; } = 15;
}

public class ShiftAssignment : BaseEntity
{
    public Guid UserId { get; set; }
    public Guid ShiftId { get; set; }
    public DateTime Date { get; set; }
    public string Status { get; set; } = "Assigned"; // Assigned, Present, Absent, Late
}

public class LaborTaskAssignment : BaseEntity
{
    public Guid TaskId { get; set; }
    public string TaskType { get; set; } = "Picking"; // Picking, Packing, Putaway, Receiving, Counting, Decanting
    public Guid UserId { get; set; }
    public DateTime AssignedAt { get; set; } = DateTime.UtcNow;
    public int Priority { get; set; } = 1;
}

public class LaborActivityEvent : BaseEntity
{
    public Guid UserId { get; set; }
    public string EventType { get; set; } = "Normal"; // Normal, Error, Exception, Rework
    public string Details { get; set; } = string.Empty;
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
}

public class TaskTimeLog : BaseEntity
{
    public Guid TaskId { get; set; }
    public Guid UserId { get; set; }
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? PausedAt { get; set; }
    public DateTime? ResumedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public double DurationMinutes { get; set; }
    public string Status { get; set; } = "Started"; // Started, Paused, Completed, Cancelled
}

public class EmployeeProductivitySnapshot : BaseEntity
{
    public Guid UserId { get; set; }
    public DateTime Date { get; set; } = DateTime.UtcNow.Date;
    public int TasksCompleted { get; set; }
    public int UnitsProcessed { get; set; }
    public decimal LinesPerHour { get; set; }
    public decimal AccuracyPercentage { get; set; } = 100m;
}

public class EmployeePerformanceMetric : BaseEntity
{
    public Guid UserId { get; set; }
    public DateTime PeriodStart { get; set; }
    public DateTime PeriodEnd { get; set; }
    public double AvgPickingTimeSeconds { get; set; }
    public decimal ReceivingLinesPerHour { get; set; }
    public decimal AccuracyRate { get; set; } = 100m;
    public decimal CompletionRate { get; set; } = 100m;
    public decimal ReworkRate { get; set; } = 0m;
}

public class WorkloadDistributionRecord : BaseEntity
{
    public Guid WarehouseId { get; set; }
    public Guid? ZoneId { get; set; }
    public Guid ReassignedFromUserId { get; set; }
    public Guid ReassignedToUserId { get; set; }
    public string Reason { get; set; } = string.Empty;
    public DateTime ReassignedAt { get; set; } = DateTime.UtcNow;
}
