using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Infrastructure.Identity;

public sealed record UserSessionRegistration(UserSession Session, string DeviceId); public sealed record UserSessionListItem(Guid Id, Guid UserId, Guid DeviceId, string? DeviceName, string? IpAddress, string? UserAgent, DateTime LastSeenAtUtc, DateTime ExpiresAtUtc, bool IsCurrent);
public sealed class UserSessionService(AppDbContext db, IHttpContextAccessor accessor, IUnusualActivityAlertHook alert)
{
    private static readonly System.Collections.Concurrent.ConcurrentDictionary<Guid, DateTime> LastTouch = new(); private HttpContext? C => accessor.HttpContext; private string? Ip => C?.Connection.RemoteIpAddress?.ToString(); private string? Agent => C?.Request.Headers["User-Agent"].ToString();
    public async Task<UserSessionRegistration> RegisterSuccessfulLoginAsync(Guid userId, Guid sessionId, DateTime expiry, CancellationToken ct)
    {
        var key = C?.Request.Headers["X-Device-Id"].ToString();
        if (string.IsNullOrWhiteSpace(key) || key.Length > 100)
            key = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
        key = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(key)));
        var device = await db.UserDevices.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.UserId == userId && x.DeviceKey == key && !x.IsDeleted, ct);
        var isNew = device is null || device.RevokedAtUtc.HasValue;
        if (device is not null && device.RevokedAtUtc.HasValue)
            device.MarkDeleted();
        if (device is null || device.RevokedAtUtc.HasValue)
        {
            device = new UserDevice(userId, key, C?.Request.Headers["X-Device-Name"].ToString(), Agent, Ip);
            db.UserDevices.Add(device);
        }
        else
            device.Touch(DateTime.UtcNow, Agent, Ip);
        var session = new UserSession(userId, sessionId, device.Id, Ip, Agent, expiry);
        db.UserSessions.Add(session);
        var name = await db.Users.IgnoreQueryFilters().Where(x => x.Id == userId).Select(x => x.UserName).SingleOrDefaultAsync(ct);
        db.LoginAuditEvents.Add(new LoginAuditEvent(userId, true, Hash(name), Ip, Agent, null));
        await db.SaveChangesAsync(ct);
        if (isNew)
            await alert.NotifyAsync(new(userId, "new_device_login", Ip, DateTime.UtcNow, 0), ct);
        return new(session, key);
    }
    public async Task RecordFailedLoginAsync(Guid? userId, string? identifier, string? failure, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(identifier))
            identifier = "[missing]";
        var hash = Hash(identifier);
        var now = DateTime.UtcNow;
        db.LoginAuditEvents.Add(new LoginAuditEvent(userId, false, hash, Ip, Agent, failure));
        await db.SaveChangesAsync(ct);
        var n = await db.LoginAuditEvents.IgnoreQueryFilters().CountAsync(x => !x.Succeeded && x.UsernameHash == hash && x.IpAddress == Ip && x.OccurredAtUtc >= now.AddMinutes(-15), ct);
        if (n >= 5 && (n == 5 || n % 10 == 0))
            await alert.NotifyAsync(new(userId, "repeated_failed_login", Ip, now, n), ct);
    }
    public Task<bool> IsSessionActiveAsync(Guid user, Guid session, CancellationToken ct) => db.UserSessions.IgnoreQueryFilters().AnyAsync(x => x.Id == session && x.UserId == user && x.User.IsActive && !x.User.IsDeleted && x.Device.RevokedAtUtc == null && !x.Device.IsDeleted && x.RevokedAtUtc == null && x.ExpiresAtUtc > DateTime.UtcNow && !x.IsDeleted, ct);
    public async Task RecordActivityAsync(Guid user, Guid session, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        if (LastTouch.TryGetValue(session, out var last) && now - last < TimeSpan.FromMinutes(5))
            return;
        LastTouch[session] = now;
        try
        {
            var s = await db.UserSessions.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == session && x.UserId == user && !x.IsDeleted, ct);
            if (s is not null && !s.RevokedAtUtc.HasValue)
            {
                s.Touch(now, s.ExpiresAtUtc, Ip, Agent);
                await db.SaveChangesAsync(ct);
            }
        }
        catch (Exception) {/* Concurrency or transient issues on activity touch must never fail user requests */}
    }
    public async Task TouchSessionAsync(Guid user, Guid session, DateTime expiry, CancellationToken ct)
    {
        var s = await db.UserSessions.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == session && x.UserId == user && !x.IsDeleted, ct);
        if (s is null || s.RevokedAtUtc.HasValue)
            throw new InvalidOperationException("Session no longer active.");
        s.Touch(DateTime.UtcNow, expiry, Ip, Agent);
    }
    public async Task<bool> RevokeSessionAsync(Guid id, string actor, CancellationToken ct)
    {
        var s = await db.UserSessions.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.Id == id && !x.IsDeleted, ct);
        if (s is null)
            return false;
        s.Revoke(DateTime.UtcNow, actor);
        var rows = await db.RefreshTokens.IgnoreQueryFilters().Where(x => x.FamilyId == id && x.RevokedAtUtc == null).ToListAsync(ct);
        foreach (var t in rows)
            t.Revoke(DateTime.UtcNow);
        await db.SaveChangesAsync(ct);
        return true;
    }
    public async Task<IReadOnlyList<UserSessionListItem>> ListActiveSessionsAsync(Guid user, Guid? current, CancellationToken ct) => await db.UserSessions.AsNoTracking().Where(x => x.UserId == user && x.RevokedAtUtc == null && x.ExpiresAtUtc > DateTime.UtcNow && x.Device.RevokedAtUtc == null && !x.Device.IsDeleted).OrderByDescending(x => x.LastSeenAtUtc).Select(x => new UserSessionListItem(x.Id, x.UserId, x.DeviceId, x.Device.Name, x.IpAddress, x.UserAgent, x.LastSeenAtUtc, x.ExpiresAtUtc, current.HasValue && x.Id == current.Value)).ToListAsync(ct);
    private static string Hash(string? s) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes((s ?? "").Trim().ToUpperInvariant())));
}
