using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Ai;

/// <summary>One call of an AI tool: who, when, which tool, a hash of the parameters and the result. Append-only.</summary>
public sealed class AiToolCall : BaseEntity
{
    private AiToolCall() { }

    public AiToolCall(string userId, bool isDelegated, string tool, string paramsHash, string outcome, int durationMs, string? correlationId, DateTime calledAt)
    {
        UserId = userId;
        IsDelegated = isDelegated;
        Tool = tool;
        ParamsHash = paramsHash;
        Outcome = outcome;
        DurationMs = durationMs;
        CorrelationId = correlationId;
        CalledAt = calledAt;
    }

    public string UserId { get; private set; } = string.Empty;
    /// <summary>True when the ai-service called with a user's short-lived AI token, false for a direct or service-account call.</summary>
    public bool IsDelegated { get; private set; }
    public string Tool { get; private set; } = string.Empty;
    /// <summary>SHA-256 of the parameters as sent (the values themselves are not stored).</summary>
    public string ParamsHash { get; private set; } = string.Empty;
    /// <summary>Ok, Denied, Invalid, NotFound or Error.</summary>
    public string Outcome { get; private set; } = string.Empty;
    public int DurationMs { get; private set; }
    public string? CorrelationId { get; private set; }
    public DateTime CalledAt { get; private set; }
}
