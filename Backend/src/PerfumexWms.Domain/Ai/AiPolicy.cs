using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Ai;

/// <summary>
/// The authority level for one action type: who must decide a card that proposes it. HumanOnly rows are locked: the AI
/// prepares evidence and a person acts in the normal screens (perfume authenticity, dangerous goods, quality release, ...).
/// </summary>
public sealed class AiPolicy : BaseEntity
{
    private AiPolicy() { }

    public AiPolicy(string actionType, string level, bool isLocked)
    {
        ActionType = actionType;
        Level = level;
        IsLocked = isLocked;
    }

    public string ActionType { get; private set; } = string.Empty;
    public string Level { get; private set; } = AiAuthorityLevels.Confirm;
    public bool IsLocked { get; private set; }

    /// <summary>Auto is allowed only for notifications, reports and drafts (docs/AI_HOOKUP.md).</summary>
    public static bool AutoAllowedFor(string actionType) =>
        actionType.StartsWith("notify.", StringComparison.Ordinal)
        || actionType.StartsWith("report.", StringComparison.Ordinal)
        || actionType.EndsWith(".draft", StringComparison.Ordinal);

    public void ChangeLevel(string level)
    {
        if (IsLocked) throw new InvalidOperationException($"The level of {ActionType} is locked.");
        Level = level;
    }
}
