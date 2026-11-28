using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/users/{userId:guid}/sessions"), Authorize(Policy = "FullSession")]
public sealed class UserSessionsController(AppDbContext db, UserSessionService sessions) : ControllerBase
{
    [HttpGet, HasPermission("User.View")]
    public async Task<IActionResult> List(Guid userId, CancellationToken ct)
    {
        if (!await db.Users.AnyAsync(x => x.Id == userId, ct))
            return NotFound();
        Guid.TryParse(User.FindFirst("sid")?.Value, out var sid);
        return Ok(await sessions.ListActiveSessionsAsync(userId, sid == Guid.Empty ? null : sid, ct));
    }
    [HttpDelete("{sessionId:guid}"), HasPermission("User.Edit")]
    public async Task<IActionResult> Revoke(Guid userId, Guid sessionId, CancellationToken ct)
    {
        if (!await db.Users.AnyAsync(x => x.Id == userId, ct))
            return NotFound();
        if (!await db.UserSessions.AnyAsync(x => x.UserId == userId && x.Id == sessionId, ct))
            return NotFound();
        return await sessions.RevokeSessionAsync(sessionId, User.FindFirst("sub")?.Value ?? "unknown", ct) ? NoContent() : NotFound();
    }
}
