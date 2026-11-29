namespace PerfumexWms.Infrastructure.Ai;

/// <summary>
/// AI flags and the ai-service connection (section <c>AiFeatures</c>). Secrets come from environment variables or user-secrets
/// (AiFeatures__ServiceKey, AiFeatures__ServiceAccountSecret), never from a committed file.
/// </summary>
public sealed class AiFeaturesOptions
{
    public const string SectionName = "AiFeatures";
    public const string ProviderMock = "mock";
    public const string ProviderReal = "real";

    /// <summary>Master switch. Off: every AI slot and page is hidden and the manual flows work as before.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>mock (answers locally, no ai-service needed) or real (calls the ai-service).</summary>
    public string Provider { get; set; } = ProviderMock;

    /// <summary>Base URL of the ai-service, for example http://localhost:8000. Only the backend calls it.</summary>
    public string? ServiceUrl { get; set; }

    /// <summary>Shared key sent as X-Service-Key to the ai-service.</summary>
    public string? ServiceKey { get; set; }

    public int TimeoutSeconds { get; set; } = 30;

    /// <summary>Password of the svc-ai service account. Unset: the account exists but cannot sign in.</summary>
    public string? ServiceAccountSecret { get; set; }

    public bool IsReal => string.Equals(Provider, ProviderReal, StringComparison.OrdinalIgnoreCase);
}
