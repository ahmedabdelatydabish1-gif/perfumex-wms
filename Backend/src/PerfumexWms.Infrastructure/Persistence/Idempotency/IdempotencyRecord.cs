namespace PerfumexWms.Infrastructure.Persistence.Idempotency;

public sealed class IdempotencyRecord
{
    /// <summary>User, method, route and key combined, so one key cannot clash across users or endpoints.</summary>
    public string Scope { get; set; } = string.Empty;

    public string RequestHash { get; set; } = string.Empty;

    public int? ResponseStatus { get; set; }

    public string? ContentType { get; set; }

    public string? ResponseBody { get; set; }

    public DateTime ExpiresAtUtc { get; set; }
}
