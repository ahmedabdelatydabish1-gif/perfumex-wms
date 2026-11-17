using PerfumexWms.Domain.Notifications;

namespace PerfumexWms.Application.Notifications;

public record SendNotificationDto(
    Guid UserId,
    string Title,
    string Message,
    string Category,
    NotificationSeverity Severity
);

public record CreateAlertRuleDto(
    string AlertType,
    decimal ThresholdValue,
    string TargetRole,
    bool IsEmailEnabled,
    bool IsInAppEnabled
);
