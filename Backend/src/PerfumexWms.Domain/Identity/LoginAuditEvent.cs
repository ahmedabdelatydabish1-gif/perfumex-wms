using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Identity;

public sealed class LoginAuditEvent : BaseEntity
{
    private LoginAuditEvent()
    {
    }
    public LoginAuditEvent(Guid? userId, bool succeeded, string? usernameHash, string? ip, string? agent, string? failure)
    {
        UserId = userId;
        Succeeded = succeeded;
        UsernameHash = Limit(usernameHash, 64);
        IpAddress = Limit(ip, 64);
        UserAgent = Limit(agent, 512);
        FailureCode = Limit(failure, 50);
        OccurredAtUtc = DateTime.UtcNow;
    }
    public Guid? UserId
    {
        get; private set;
    }
    public bool Succeeded
    {
        get; private set;
    }
    public string? UsernameHash
    {
        get; private set;
    }
    public string? IpAddress
    {
        get; private set;
    }
    public string? UserAgent
    {
        get; private set;
    }
    public string? FailureCode
    {
        get; private set;
    }
    public DateTime OccurredAtUtc
    {
        get; private set;
    }
    private static string? Limit(string? v, int n) => string.IsNullOrWhiteSpace(v) ? null : v.Trim()[..Math.Min(v.Trim().Length, n)];
}
