using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Notifications;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/notifications")]
public class NotificationsController : ControllerBase
{
    private readonly INotificationService _service;

    public NotificationsController(INotificationService service) => _service = service;

    [HttpPost]
    public async Task<IActionResult> Send([FromBody] SendNotificationDto req, CancellationToken ct) =>
        Ok(await _service.SendNotificationAsync(req, ct));

    [HttpGet("user/{userId:guid}")]
    public async Task<IActionResult> GetUserNotifications(Guid userId, [FromQuery] bool unreadOnly = false, CancellationToken ct = default) =>
        Ok(await _service.GetUserNotificationsAsync(userId, unreadOnly, ct));

    [HttpPut("{id:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid id, CancellationToken ct)
    {
        await _service.MarkAsReadAsync(id, ct);
        return NoContent();
    }
}
