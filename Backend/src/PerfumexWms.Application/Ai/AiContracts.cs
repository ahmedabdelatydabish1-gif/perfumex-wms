using System.Security.Claims;
using System.Text.Json;
using PerfumexWms.Application.Exceptions;

namespace PerfumexWms.Application.Ai;

// Names shared with the ai-service and the frontend live in docs/AI_HOOKUP.md: change both together.

/// <summary>Text in both languages, as every card carries it.</summary>
public sealed record AiTextDto(string Ar, string En);

/// <summary>A number the card relies on, with the tool it came from. Every number in the text must be one of these.</summary>
public sealed record AiFactDto(string Key, JsonElement Value, string? Unit = null, string? Tool = null);

public sealed record AiProposedActionDto(string Type, JsonElement Params, IReadOnlyList<string>? EditableParams = null);

public sealed record AiEntityRefDto(string EntityType, Guid EntityId);

public sealed record AiPreparedByDto(string Kind, string Name);

/// <summary>What the AI sends to create a card (CP-2). The backend adds id, status, level and the decision.</summary>
public sealed record CreateAiCardRequest(
    string Kind,
    AiTextDto Title,
    AiTextDto? Signal,
    AiTextDto? Why,
    IReadOnlyList<AiFactDto>? Facts,
    AiProposedActionDto? ProposedAction,
    AiEntityRefDto? Entity,
    AiPreparedByDto? PreparedBy,
    string? DedupeKey,
    DateTime? ExpiresAt,
    Guid? WarehouseId = null);

/// <summary>DecidedBy is the user id; DecidedByName the display name shown on screen.</summary>
public sealed record AiDecisionDto(string Outcome, string DecidedBy, string? DecidedByName, DateTime DecidedAt, string? Note, JsonElement? ExecutedParams, string? Result);

public sealed record AiCardDto(
    Guid Id,
    string Kind,
    string Status,
    string Level,
    AiTextDto Title,
    AiTextDto Signal,
    AiTextDto Why,
    IReadOnlyList<AiFactDto> Facts,
    AiProposedActionDto? ProposedAction,
    AiEntityRefDto? Entity,
    AiPreparedByDto PreparedBy,
    string? DedupeKey,
    DateTime? ExpiresAt,
    Guid? WarehouseId,
    DateTime CreatedAt,
    AiDecisionDto? Decision,
    /// <summary>The outcomes the backend accepts for this card in its current state and level.</summary>
    IReadOnlyList<string> AllowedOutcomes);

/// <summary>Result of creating a card: Created is false when an open card with the same dedupe key already existed.</summary>
public sealed record AiCardCreateResult(AiCardDto Card, bool Created);

public sealed record AiCardFilter(string? Status = null, string? Kind = null, string? EntityType = null, Guid? EntityId = null, Guid? WarehouseId = null, int Page = 1, int PageSize = 20);

public sealed record AiCardSummaryDto(int Open, IReadOnlyDictionary<string, int> OpenByKind, IReadOnlyDictionary<string, int> OpenByLevel, IReadOnlyDictionary<string, int> ByStatus);

/// <summary>A person's decision on a card. Params is only for Modify and may change only the card's editable parameters.</summary>
public sealed record DecideAiCardRequest(string Outcome, string? Note = null, JsonElement? Params = null);

public sealed record AiPolicyEntryDto(string ActionType, string Level, bool IsLocked, bool HasHandler, string? Permission);

public sealed record UpdateAiPolicyRequest(IReadOnlyList<AiPolicyLevelChange> Changes);

public sealed record AiPolicyLevelChange(string ActionType, string Level);

public sealed record AiConfigDto(
    bool Enabled,
    string Provider,
    bool ServiceConfigured,
    /// <summary>Real provider only: whether the ai-service answered GET /health within 2 seconds. Null in mock mode.</summary>
    bool? ServiceReachable,
    IReadOnlyDictionary<string, bool> Slots,
    IReadOnlyList<string> Pages,
    IReadOnlyDictionary<string, bool> Can);

/// <summary>The agent jobs (CP-2). The ai-service runs them as svc-ai: it reads through the tools and proposes through cards.</summary>
public static class AiJobs
{
    public const string MorningBrief = "morning-brief";
    public const string ReplenishmentScan = "replenishment-scan";
    public const string ExpiryScan = "expiry-scan";
    public const string AnomalyScan = "anomaly-scan";
    public static readonly IReadOnlyList<string> All = [MorningBrief, ReplenishmentScan, ExpiryScan, AnomalyScan];
    /// <summary>The jobs that are built. The others answer invalid-contract until their phase.</summary>
    public static readonly IReadOnlyList<string> Built = [MorningBrief, ReplenishmentScan];
}

public sealed record RunAiJobRequest(Guid? WarehouseId);

/// <summary>What a job run did: the cards it made (Created) or found already there (Existing), and the needs it left out (Skipped).</summary>
public sealed record AiJobRunDto(string Job, string Mode, Guid WarehouseId, IReadOnlyList<Guid> CardIds, int Created, int Existing, int Skipped, IReadOnlyList<string> Notes);

public interface IAiJobService
{
    Task<AiJobRunDto> RunAsync(string name, RunAiJobRequest request, CancellationToken ct = default);
}

public sealed record AiChatTurnDto(string Role, string Text);

/// <summary>CP-6: a question to the assistant. Context may carry the screen's warehouseId.</summary>
public sealed record AskAiAssistantRequest(string Message, string? Locale = null, IReadOnlyList<AiChatTurnDto>? History = null, JsonElement? Context = null);

public sealed record AiCitationDto(string Tool, DateTime? AsOf, string? Label);

public sealed record AiToolCallInfoDto(string Tool, string Outcome);

/// <summary>The assistant's answer. Every number in Answer is one of Facts (checked by the backend's number guard).</summary>
public sealed record AiAskResultDto(
    string Answer,
    IReadOnlyList<AiFactDto> Facts,
    IReadOnlyList<AiCitationDto> Citations,
    IReadOnlyList<AiToolCallInfoDto> ToolCalls,
    IReadOnlyList<Guid> CardIds,
    string Mode);

public interface IAiAssistantService
{
    Task<AiAskResultDto> AskAsync(AskAiAssistantRequest request, ClaimsPrincipal caller, CancellationToken ct = default);
}

public interface IAiCardService
{
    Task<AiCardCreateResult> CreateAsync(CreateAiCardRequest request, CancellationToken ct = default);
    Task<Paging.PagedResult<AiCardDto>> ListAsync(AiCardFilter filter, ClaimsPrincipal caller, CancellationToken ct = default);
    Task<AiCardDto> GetAsync(Guid id, ClaimsPrincipal caller, CancellationToken ct = default);
    Task<AiCardSummaryDto> SummaryAsync(Guid? warehouseId, CancellationToken ct = default);
    Task<AiCardDto> DecideAsync(Guid id, DecideAiCardRequest request, ClaimsPrincipal caller, CancellationToken ct = default);
}

public interface IAiPolicyService
{
    Task<IReadOnlyList<AiPolicyEntryDto>> GetAsync(CancellationToken ct = default);
    Task<IReadOnlyList<AiPolicyEntryDto>> UpdateAsync(UpdateAiPolicyRequest request, CancellationToken ct = default);
    Task<string> LevelForAsync(string? actionType, CancellationToken ct = default);
}

/// <summary>
/// One action type a card can propose. The handler declares the permission the person needs, checks the parameters and
/// executes through the existing application services. A new action type needs a handler before a card can execute it.
/// </summary>
public interface IAiActionHandler
{
    string ActionType { get; }
    string Permission { get; }
    /// <summary>Returns the problems with the parameters; empty when they are valid.</summary>
    Task<IReadOnlyList<string>> ValidateAsync(JsonElement parameters, CancellationToken ct);
    /// <summary>Executes and returns a short result text for the card.</summary>
    Task<string> ExecuteAsync(JsonElement parameters, CancellationToken ct);
}

/// <summary>A read (or preview) tool the AI may call (CP-1). It wraps an existing service and needs the same permission as the screen.</summary>
public interface IAiTool
{
    string Name { get; }
    /// <summary>read or preview (dry run). Tools never write.</summary>
    string Level { get; }
    string Permission { get; }
    string Description { get; }
    IReadOnlyList<AiToolParameter> Parameters { get; }
    Task<object?> RunAsync(AiToolArguments args, CancellationToken ct);
}

public sealed record AiToolParameter(string Name, string Type, bool Required, string Description);

public sealed record AiToolDescriptor(string Name, string Level, string Permission, string Description, IReadOnlyList<AiToolParameter> Parameters);

public sealed record AiToolResult(string Tool, object? Data, DateTime AsOf);

/// <summary>The JSON arguments of a tool call with typed readers; a missing required or malformed value is invalid-contract.</summary>
public sealed class AiToolArguments(JsonElement root)
{
    public JsonElement Root { get; } = root;

    private JsonElement? Get(string name)
    {
        if (Root.ValueKind != JsonValueKind.Object) return null;
        foreach (var property in Root.EnumerateObject())
        {
            if (string.Equals(property.Name, name, StringComparison.OrdinalIgnoreCase) && property.Value.ValueKind is not JsonValueKind.Null and not JsonValueKind.Undefined)
                return property.Value;
        }
        return null;
    }

    public Guid? Guid(string name, bool required = false)
    {
        var value = Get(name);
        if (value is null) return required ? throw AiProblems.InvalidContract($"'{name}' is required.") : null;
        if (value.Value.ValueKind == JsonValueKind.String && System.Guid.TryParse(value.Value.GetString(), out var id)) return id;
        throw AiProblems.InvalidContract($"'{name}' must be a GUID.");
    }

    public string? String(string name, bool required = false, int maxLength = 200)
    {
        var value = Get(name);
        if (value is null) return required ? throw AiProblems.InvalidContract($"'{name}' is required.") : null;
        if (value.Value.ValueKind != JsonValueKind.String) throw AiProblems.InvalidContract($"'{name}' must be text.");
        var text = value.Value.GetString()!.Trim();
        if (text.Length > maxLength) throw AiProblems.InvalidContract($"'{name}' is longer than {maxLength} characters.");
        return text.Length == 0 ? (required ? throw AiProblems.InvalidContract($"'{name}' is required.") : null) : text;
    }

    public decimal? Decimal(string name, bool required = false)
    {
        var value = Get(name);
        if (value is null) return required ? throw AiProblems.InvalidContract($"'{name}' is required.") : null;
        if (value.Value.ValueKind == JsonValueKind.Number && value.Value.TryGetDecimal(out var number)) return number;
        throw AiProblems.InvalidContract($"'{name}' must be a number.");
    }

    public int Int(string name, int fallback, int min, int max)
    {
        var value = Get(name);
        if (value is null) return fallback;
        if (value.Value.ValueKind == JsonValueKind.Number && value.Value.TryGetInt32(out var number)) return Math.Clamp(number, min, max);
        throw AiProblems.InvalidContract($"'{name}' must be a whole number.");
    }

    public DateTime? Date(string name)
    {
        var value = Get(name);
        if (value is null) return null;
        if (value.Value.ValueKind == JsonValueKind.String && DateTime.TryParse(value.Value.GetString(), System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AdjustToUniversal | System.Globalization.DateTimeStyles.AssumeUniversal, out var date)) return date;
        throw AiProblems.InvalidContract($"'{name}' must be a date (yyyy-MM-dd).");
    }
}

/// <summary>Calls to the ai-service. The real client sends X-Service-Key; the mock answers locally (AiFeatures:Provider = mock).</summary>
public interface IAiServiceClient
{
    string Mode { get; }
    Task<bool> IsHealthyAsync(CancellationToken ct = default);
    /// <summary>POSTs a JSON body to an ai-service path (for example /agent/ask) and returns its JSON answer.</summary>
    Task<JsonElement> PostAsync(string path, object body, string? userToken, CancellationToken ct = default);
}

/// <summary>The ProblemDetails types of the AI plumbing (docs/AI_HOOKUP.md): ai-unavailable, ai-timeout, permission-denied, invalid-contract, stale-card.</summary>
public static class AiProblems
{
    public static AppException Unavailable() => new("ai-unavailable", Localization.MessageKeys.AiUnavailable, 503);
    public static AppException Timeout() => new("ai-timeout", Localization.MessageKeys.AiTimeout, 504);
    public static AppException PermissionDenied() => new("permission-denied", Localization.MessageKeys.PermissionDenied, 403);
    public static AppException InvalidContract(string detail) =>
        new("invalid-contract", Localization.MessageKeys.AiInvalidContract, 422, [new FieldError("contract", "invalid_contract", detail)]);
    public static AppException StaleCard() => new("stale-card", Localization.MessageKeys.AiStaleCard, 409);
}
