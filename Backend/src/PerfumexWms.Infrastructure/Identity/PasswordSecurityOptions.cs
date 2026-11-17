namespace PerfumexWms.Infrastructure.Identity;
public sealed class PasswordSecurityOptions
{
    public const string SectionName = "Security:Passwords";
    public int Iterations { get; set; } = 600_000;
    public int SaltSizeBytes { get; set; } = 16;
    public int HashSizeBytes { get; set; } = 32;
    public int MinimumLength { get; set; } = 12;
    public bool RequireUppercase { get; set; } = true;
    public bool RequireLowercase { get; set; } = true;
    public bool RequireDigit { get; set; } = true;
    public bool RequireNonAlphanumeric { get; set; } = true;
    public int MaxFailedAttempts { get; set; } = 5;
    public TimeSpan LockoutDuration { get; set; } = TimeSpan.FromMinutes(15);
    public TimeSpan ResetTokenLifetime { get; set; } = TimeSpan.FromMinutes(30);
}
