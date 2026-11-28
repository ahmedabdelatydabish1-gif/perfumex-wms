using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/users/{userId:guid}/devices"), Authorize(Policy = "FullSession")]
public sealed class UserDevicesController(AppDbContext db, UserSessionService sessions) : ControllerBase
{
    [HttpGet, HasPermission("User.View")]
    public async Task<IActionResult> List(Guid userId, CancellationToken ct)
    {
        if (!await db.Users.AnyAsync(x => x.Id == userId, ct))
            return NotFound();
        return Ok(await db.UserDevices.AsNoTracking().Where(x => x.UserId == userId).OrderByDescending(x => x.LastSeenAtUtc).Select(x => new { x.Id, x.Name, x.LastIpAddress, x.FirstSeenAtUtc, x.LastSeenAtUtc, x.RevokedAtUtc, active = x.RevokedAtUtc == null }).ToListAsync(ct));
    }
    [HttpDelete("{deviceId:guid}"), HasPermission("User.Edit")]
    public async Task<IActionResult> Revoke(Guid userId, Guid deviceId, CancellationToken ct)
    {
        if (!await db.Users.AnyAsync(x => x.Id == userId, ct))
            return NotFound();
        var device = await db.UserDevices.SingleOrDefaultAsync(x => x.Id == deviceId && x.UserId == userId, ct);
        if (device is null)
            return NotFound();
        device.Revoke(DateTime.UtcNow);
        var ids = await db.UserSessions.IgnoreQueryFilters().Where(x => x.DeviceId == deviceId && x.RevokedAtUtc == null).Select(x => x.Id).ToListAsync(ct);
        foreach (var id in ids)
            await sessions.RevokeSessionAsync(id, User.FindFirst("sub")?.Value ?? "unknown", ct);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }
}
