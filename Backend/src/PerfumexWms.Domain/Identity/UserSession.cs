using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Identity;

public sealed class UserSession : BaseEntity
{
    private UserSession()
    {
    }
    public UserSession(Guid userId, Guid sessionId, Guid deviceId, string? ip, string? agent, DateTime expires)
    {
        if (userId == Guid.Empty || sessionId == Guid.Empty || deviceId == Guid.Empty)
            throw new ArgumentException("User, session and device required.");
        Id = sessionId;
        UserId = userId;
        DeviceId = deviceId;
        IpAddress = Limit(ip, 64);
        UserAgent = Limit(agent, 512);
        CreatedAt = DateTime.UtcNow;
        LastSeenAtUtc = CreatedAt;
        ExpiresAtUtc = expires;
    }
    public Guid UserId
    {
        get; private set;
    }
    public User User { get; private set; } = null!; public Guid DeviceId
    {
        get; private set;
    }
    public UserDevice Device { get; private set; } = null!; public string? IpAddress
    {
        get; private set;
    }
    public string? UserAgent
    {
        get; private set;
    }
    public DateTime LastSeenAtUtc
    {
        get; private set;
    }
    public DateTime ExpiresAtUtc
    {
        get; private set;
    }
    public DateTime? RevokedAtUtc
    {
        get; private set;
    }
    public string? RevokedByUserId
    {
        get; private set;
    }
    public void Touch(DateTime now, DateTime expiry, string? ip, string? agent)
    {
        if (RevokedAtUtc.HasValue)
            throw new InvalidOperationException("Session revoked.");
        LastSeenAtUtc = now;
        ExpiresAtUtc = expiry;
        IpAddress = Limit(ip, 64);
        UserAgent = Limit(agent, 512);
    }
    public void Revoke(DateTime now, string? actor)
    {
        RevokedAtUtc ??= now;
        RevokedByUserId = Limit(actor, 100);
    }
    private static string? Limit(string? v, int n) => string.IsNullOrWhiteSpace(v) ? null : v.Trim()[..Math.Min(v.Trim().Length, n)];
}
