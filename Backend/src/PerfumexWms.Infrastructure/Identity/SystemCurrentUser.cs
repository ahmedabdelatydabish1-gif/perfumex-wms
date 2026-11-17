using PerfumexWms.Application.Abstractions;

namespace PerfumexWms.Infrastructure.Identity;

/// <summary>Trusted non-HTTP identity for migrations and controlled background work.</summary>
public sealed class SystemCurrentUser : ICurrentUser
{
    public string UserId => "system";
    public bool IsSystemContext => true;
}
