using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Notifications;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

/// <summary>
/// Notifications. Reading and marking as read are limited to the signed-in user's own notifications (login only);
/// sending a notification to someone else needs a permission.
/// </summary>
[ApiController]
[Route("api/v1/notifications")]
public class NotificationsController : ControllerBase
{
    private readonly INotificationService _service;
    private readonly ICurrentUser _currentUser;

    public NotificationsController(INotificationService service, ICurrentUser currentUser)
    {
        _service = service;
        _currentUser = currentUser;
    }

    [HasPermission("Notification.Create")]
    [HttpPost]
    public async Task<IActionResult> Send([FromBody] SendNotificationDto req, CancellationToken ct) =>
        Ok(await _service.SendNotificationAsync(req, ct));

    // The user comes from the token; the old route "user/{userId}" let anyone read anyone's notifications.
    [HttpGet("mine")]
    public async Task<IActionResult> GetMyNotifications([FromQuery] bool unreadOnly = false, CancellationToken ct = default)
    {
        var userId = _currentUser.Id;
        if (userId == Guid.Empty) return Unauthorized();
        return Ok(await _service.GetUserNotificationsAsync(userId, unreadOnly, ct));
    }

    [HttpPut("{id:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid id, CancellationToken ct)
    {
        var userId = _currentUser.Id;
        if (userId == Guid.Empty) return Unauthorized();

        // Only the owner may mark a notification as read.
        var mine = await _service.GetUserNotificationsAsync(userId, unreadOnly: false, ct);
        if (!mine.Any(n => n.Id == id)) return NotFound();

        await _service.MarkAsReadAsync(id, ct);
        return NoContent();
    }
}
