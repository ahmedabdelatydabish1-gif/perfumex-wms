using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Identity;

public sealed class UserDevice : BaseEntity
{
    private UserDevice()
    {
    }
    public UserDevice(Guid userId, string deviceKey, string? name, string? userAgent, string? ipAddress)
    {
        if (userId == Guid.Empty)
            throw new ArgumentException("User required.", nameof(userId));
        if (string.IsNullOrWhiteSpace(deviceKey) || deviceKey.Length > 100)
            throw new ArgumentException("Device ID must be at most 100 characters.", nameof(deviceKey));
        UserId = userId;
        DeviceKey = deviceKey;
        Name = Limit(name, 100);
        UserAgent = Limit(userAgent, 512);
        LastIpAddress = Limit(ipAddress, 64);
        FirstSeenAtUtc = LastSeenAtUtc = DateTime.UtcNow;
    }
    public Guid UserId
    {
        get; private set;
    }
    public User User { get; private set; } = null!; public string DeviceKey { get; private set; } = string.Empty; public string? Name
    {
        get; private set;
    }
    public string? UserAgent
    {
        get; private set;
    }
    public string? LastIpAddress
    {
        get; private set;
    }
    public DateTime FirstSeenAtUtc
    {
        get; private set;
    }
    public DateTime LastSeenAtUtc
    {
        get; private set;
    }
    public DateTime? RevokedAtUtc
    {
        get; private set;
    }
    public void Touch(DateTime now, string? agent, string? ip)
    {
        if (RevokedAtUtc.HasValue)
            throw new InvalidOperationException("Device revoked.");
        LastSeenAtUtc = now;
        UserAgent = Limit(agent, 512);
        LastIpAddress = Limit(ip, 64);
    }
    public void Revoke(DateTime now) => RevokedAtUtc ??= now;
    private static string? Limit(string? v, int n) => string.IsNullOrWhiteSpace(v) ? null : v.Trim()[..Math.Min(v.Trim().Length, n)];
}
