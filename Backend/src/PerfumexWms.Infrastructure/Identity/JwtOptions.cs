namespace PerfumexWms.Infrastructure.Identity;
public sealed class JwtOptions
{
    public const string SectionName = "Authentication:Jwt";
    public string Issuer { get; set; } = "perfumex-wms-dev";
    public string Audience { get; set; } = "perfumex-wms-api";
    public string SigningKey { get; set; } = string.Empty;
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 7;
}
