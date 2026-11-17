using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Notifications;
using PerfumexWms.Domain.Notifications;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class NotificationService : INotificationService
{
    private readonly AppDbContext _db;

    public NotificationService(AppDbContext db) => _db = db;

    public async Task<Notification> SendNotificationAsync(SendNotificationDto dto, CancellationToken ct = default)
    {
        var notif = new Notification
        {
            UserId = dto.UserId,
            Title = dto.Title,
            Message = dto.Message,
            Category = dto.Category,
            Severity = dto.Severity,
            IsRead = false
        };

        _db.Set<Notification>().Add(notif);
        await _db.SaveChangesAsync(ct);
        return notif;
    }

    public async Task<List<Notification>> GetUserNotificationsAsync(Guid userId, bool unreadOnly = false, CancellationToken ct = default)
    {
        var q = _db.Set<Notification>().Where(n => n.UserId == userId);
        if (unreadOnly) q = q.Where(n => !n.IsRead);
        return await q.OrderByDescending(n => n.CreatedAtUtc).ToListAsync(ct);
    }

    public async Task MarkAsReadAsync(Guid notificationId, CancellationToken ct = default)
    {
        var notif = await _db.Set<Notification>().FirstOrDefaultAsync(n => n.Id == notificationId, ct);
        if (notif != null)
        {
            notif.IsRead = true;
            await _db.SaveChangesAsync(ct);
        }
    }

    public async Task TriggerAlertAsync(string alertType, decimal value, string contextMessage, CancellationToken ct = default)
    {
        var notif = new Notification
        {
            UserId = Guid.Empty,
            Title = $"Alert: {alertType}",
            Message = $"Threshold reached: {value}. Details: {contextMessage}",
            Category = alertType,
            Severity = NotificationSeverity.Critical
        };
        _db.Set<Notification>().Add(notif);
        await _db.SaveChangesAsync(ct);
    }
}
