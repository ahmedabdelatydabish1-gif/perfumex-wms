using PerfumexWms.Application.Abstractions;

namespace PerfumexWms.Infrastructure.Identity;

/// <summary>Fallback user for work that runs without a signed-in user (seeding, background jobs).</summary>
public sealed class SystemCurrentUser : ICurrentUser
{
    public string UserId => "system";
}
