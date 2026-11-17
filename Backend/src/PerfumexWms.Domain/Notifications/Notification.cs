using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Notifications;

public enum NotificationSeverity { Info, Warning, Critical }

public class Notification : BaseEntity
{
    public Guid UserId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty; // LowStock, Expiry, OverdueTask, PendingApproval, QCRejection, Recall, etc.
    public NotificationSeverity Severity { get; set; } = NotificationSeverity.Info;
    public bool IsRead { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class AlertRule : BaseEntity
{
    public string AlertType { get; set; } = string.Empty;
    public decimal ThresholdValue { get; set; }
    public string TargetRole { get; set; } = "WarehouseSupervisor";
    public bool IsEmailEnabled { get; set; } = true;
    public bool IsInAppEnabled { get; set; } = true;
}

public class NotificationPreference : BaseEntity
{
    public Guid UserId { get; set; }
    public string Category { get; set; } = string.Empty;
    public bool EmailEnabled { get; set; } = true;
    public bool InAppEnabled { get; set; } = true;
}
