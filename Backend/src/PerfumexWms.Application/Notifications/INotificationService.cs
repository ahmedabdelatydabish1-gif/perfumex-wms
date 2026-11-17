using PerfumexWms.Domain.Notifications;

namespace PerfumexWms.Application.Notifications;

public interface INotificationService
{
    Task<Notification> SendNotificationAsync(SendNotificationDto dto, CancellationToken ct = default);
    Task<List<Notification>> GetUserNotificationsAsync(Guid userId, bool unreadOnly = false, CancellationToken ct = default);
    Task MarkAsReadAsync(Guid notificationId, CancellationToken ct = default);
    Task TriggerAlertAsync(string alertType, decimal value, string contextMessage, CancellationToken ct = default);
}
