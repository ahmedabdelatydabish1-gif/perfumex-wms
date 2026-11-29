using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Ai;

/// <summary>Kinds of AI card (docs/AI_HOOKUP.md, CP-2).</summary>
public static class AiCardKinds
{
    public const string Decision = "Decision";
    public const string Brief = "Brief";
    public const string Alert = "Alert";
    public static readonly IReadOnlySet<string> All = new HashSet<string>([Decision, Brief, Alert], StringComparer.Ordinal);
}

public static class AiCardStatuses
{
    public const string Open = "Open";
    public const string Executed = "Executed";
    public const string Failed = "Failed";
    public const string Rejected = "Rejected";
    public const string Dismissed = "Dismissed";
    public const string Resolved = "Resolved";
    public const string Expired = "Expired";
}

/// <summary>Who must decide an action type (docs/AI_HOOKUP.md, "Authority levels").</summary>
public static class AiAuthorityLevels
{
    public const string Auto = "Auto";
    public const string Confirm = "Confirm";
    public const string Approve = "Approve";
    public const string HumanOnly = "HumanOnly";
    public static readonly IReadOnlySet<string> All = new HashSet<string>([Auto, Confirm, Approve, HumanOnly], StringComparer.Ordinal);
}

public static class AiCardOutcomes
{
    public const string Approve = "Approve";
    public const string Modify = "Modify";
    public const string Reject = "Reject";
    public const string Dismiss = "Dismiss";
    public const string Resolve = "Resolve";
    public static readonly IReadOnlySet<string> All = new HashSet<string>([Approve, Modify, Reject, Dismiss, Resolve], StringComparer.Ordinal);
}

/// <summary>
/// A suggestion from the AI: the signal, the reason, the numbers (facts) and an optional proposed action. The AI fills the
/// content; the backend fills the status, the level (from the policy) and the decision. Text is stored in Arabic and English.
/// </summary>
public sealed class AiCard : BaseEntity, ICompanyScoped
{
    private AiCard() { }

    public AiCard(
        Guid companyId,
        Guid? warehouseId,
        string kind,
        string level,
        AiText title,
        AiText signal,
        AiText why,
        string factsJson,
        string? actionType,
        string? actionParamsJson,
        string? editableParamsJson,
        string? entityType,
        Guid? entityId,
        string preparedByKind,
        string preparedByName,
        string? dedupeKey,
        DateTime? expiresAt,
        string createdByUserId)
    {
        CompanyId = companyId;
        WarehouseId = warehouseId;
        Kind = kind;
        Level = level;
        TitleAr = title.Ar;
        TitleEn = title.En;
        SignalAr = signal.Ar;
        SignalEn = signal.En;
        WhyAr = why.Ar;
        WhyEn = why.En;
        FactsJson = factsJson;
        ActionType = actionType;
        ActionParamsJson = actionParamsJson;
        EditableParamsJson = editableParamsJson;
        EntityType = entityType;
        EntityId = entityId;
        PreparedByKind = preparedByKind;
        PreparedByName = preparedByName;
        DedupeKey = dedupeKey;
        ExpiresAt = expiresAt;
        CreatedByUserId = createdByUserId;
        Status = AiCardStatuses.Open;
    }

    public Guid CompanyId { get; private set; }
    public Guid? WarehouseId { get; private set; }
    public string Kind { get; private set; } = AiCardKinds.Decision;
    public string Status { get; private set; } = AiCardStatuses.Open;
    public string Level { get; private set; } = AiAuthorityLevels.Confirm;
    public string TitleAr { get; private set; } = string.Empty;
    public string TitleEn { get; private set; } = string.Empty;
    public string SignalAr { get; private set; } = string.Empty;
    public string SignalEn { get; private set; } = string.Empty;
    public string WhyAr { get; private set; } = string.Empty;
    public string WhyEn { get; private set; } = string.Empty;
    /// <summary>JSON array of { key, value, unit, tool }: every number stated in the text must be here.</summary>
    public string FactsJson { get; private set; } = "[]";
    public string? ActionType { get; private set; }
    public string? ActionParamsJson { get; private set; }
    public string? EditableParamsJson { get; private set; }
    public string? EntityType { get; private set; }
    public Guid? EntityId { get; private set; }
    public string PreparedByKind { get; private set; } = "Agent";
    public string PreparedByName { get; private set; } = string.Empty;
    public string? DedupeKey { get; private set; }
    public DateTime? ExpiresAt { get; private set; }
    public string CreatedByUserId { get; private set; } = string.Empty;

    public string? DecisionOutcome { get; private set; }
    public string? DecidedByUserId { get; private set; }
    public DateTime? DecidedAt { get; private set; }
    public string? DecisionNote { get; private set; }
    /// <summary>The parameters actually executed (after a Modify), kept beside the proposed ones.</summary>
    public string? ExecutedParamsJson { get; private set; }
    public string? ExecutionResult { get; private set; }

    public bool IsOpen => Status == AiCardStatuses.Open;
    public bool IsExpired(DateTime utcNow) => ExpiresAt is { } expires && expires <= utcNow;

    public void RecordDecision(string outcome, string userId, string? note, DateTime utcNow)
    {
        DecisionOutcome = outcome;
        DecidedByUserId = userId;
        DecisionNote = note;
        DecidedAt = utcNow;
        Status = outcome switch
        {
            AiCardOutcomes.Reject => AiCardStatuses.Rejected,
            AiCardOutcomes.Dismiss => AiCardStatuses.Dismissed,
            AiCardOutcomes.Resolve => AiCardStatuses.Resolved,
            _ => Status,
        };
    }

    public void MarkExecuted(string executedParamsJson, string? result)
    {
        Status = AiCardStatuses.Executed;
        ExecutedParamsJson = executedParamsJson;
        ExecutionResult = result;
    }

    public void MarkFailed(string executedParamsJson, string reason)
    {
        Status = AiCardStatuses.Failed;
        ExecutedParamsJson = executedParamsJson;
        ExecutionResult = reason;
    }

    public void MarkExpired() => Status = AiCardStatuses.Expired;
}

/// <summary>Text in both languages.</summary>
public sealed record AiText(string Ar, string En);
