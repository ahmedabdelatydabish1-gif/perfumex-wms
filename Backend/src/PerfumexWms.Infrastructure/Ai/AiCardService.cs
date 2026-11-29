using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Paging;
using PerfumexWms.Domain.Ai;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Ai;

/// <summary>The action handlers by action type (tasks20 T060). A card can execute only an action type that has one.</summary>
public sealed class AiActionHandlerRegistry(IEnumerable<IAiActionHandler> handlers)
{
    private readonly Dictionary<string, IAiActionHandler> _handlers = handlers.ToDictionary(h => h.ActionType, StringComparer.Ordinal);

    public IAiActionHandler? Find(string? actionType) => actionType is not null && _handlers.TryGetValue(actionType, out var handler) ? handler : null;

    public IReadOnlyCollection<IAiActionHandler> All => _handlers.Values;
}

/// <summary>
/// AI cards (CP-2, tasks20 T055 to T058). The AI proposes, a person decides, the backend validates again and executes through the
/// action's handler. The number guard runs on create and again before executing.
/// </summary>
public sealed class AiCardService(
    AppDbContext db,
    ICurrentUser currentUser,
    IActiveCompanyResolver companies,
    IAiPolicyService policy,
    AiActionHandlerRegistry handlers,
    IAuthorizationService authorization,
    IOptions<AiFeaturesOptions> options) : IAiCardService
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<AiCardCreateResult> CreateAsync(CreateAiCardRequest request, CancellationToken ct = default)
    {
        EnsureEnabled();
        if (!AiCardKinds.All.Contains(request.Kind ?? string.Empty)) throw AiProblems.InvalidContract("'kind' must be Decision, Brief or Alert.");
        var title = Text(request.Title, "title", 300, required: true);
        var signal = Text(request.Signal, "signal", 1000, required: false);
        var why = Text(request.Why, "why", 2000, required: false);
        var facts = request.Facts ?? [];
        if (facts.Any(f => string.IsNullOrWhiteSpace(f.Key))) throw AiProblems.InvalidContract("Every fact needs a key.");

        var unbacked = AiNumberGuard.UnbackedNumbers([title.Ar, title.En, signal.Ar, signal.En, why.Ar, why.En], facts.Select(f => f.Value));
        if (unbacked.Count > 0) throw AiProblems.InvalidContract($"Numbers in the text that are not in the facts: {string.Join(", ", unbacked)}.");

        string? actionType = null, paramsJson = null, editableJson = null;
        if (request.ProposedAction is { } action)
        {
            actionType = action.Type?.Trim();
            if (string.IsNullOrEmpty(actionType)) throw AiProblems.InvalidContract("'proposedAction.type' is required.");
            if (action.Params.ValueKind != JsonValueKind.Object) throw AiProblems.InvalidContract("'proposedAction.params' must be an object.");
            var level = await policy.LevelForAsync(actionType, ct);
            var handler = handlers.Find(actionType);
            if (handler is null && level != AiAuthorityLevels.HumanOnly)
                throw AiProblems.InvalidContract($"No handler for the action type '{actionType}': add the handler before cards can propose it.");
            if (handler is not null)
            {
                var problems = await handler.ValidateAsync(action.Params, ct);
                if (problems.Count > 0) throw AiProblems.InvalidContract(string.Join(" ", problems));
            }
            var editable = action.EditableParams ?? [];
            var known = action.Params.EnumerateObject().Select(p => p.Name).ToHashSet(StringComparer.Ordinal);
            if (editable.Any(name => !known.Contains(name))) throw AiProblems.InvalidContract("'editableParams' may name only parameters in 'params'.");
            paramsJson = action.Params.GetRawText();
            editableJson = JsonSerializer.Serialize(editable, Json);
        }
        else if (request.Kind == AiCardKinds.Decision)
        {
            throw AiProblems.InvalidContract("A Decision card needs a proposedAction.");
        }

        if (request.ExpiresAt is { } expires && expires <= DateTime.UtcNow) throw AiProblems.InvalidContract("'expiresAt' is in the past.");
        var dedupeKey = string.IsNullOrWhiteSpace(request.DedupeKey) ? null : request.DedupeKey.Trim();
        if (dedupeKey?.Length > 300) throw AiProblems.InvalidContract("'dedupeKey' is longer than 300 characters.");

        if (dedupeKey is not null)
        {
            // The same key never makes a second card while the first one is open, and not after a person decided it either: a
            // proposal rejected or dismissed today is not proposed again today (the agents put the date in the key). Only an
            // expired or failed card lets the key be used again.
            var existing = await db.AiCards.Where(c => c.DedupeKey == dedupeKey).OrderByDescending(c => c.CreatedAt).FirstOrDefaultAsync(ct);
            if (existing is { Status: AiCardStatuses.Open } && existing.IsExpired(DateTime.UtcNow))
            {
                existing.MarkExpired();
                await db.SaveChangesAsync(ct);
            }
            else if (existing is not null && existing.Status is not (AiCardStatuses.Expired or AiCardStatuses.Failed))
            {
                return new AiCardCreateResult((await MapAsync([existing], null, ct))[0], Created: false);
            }
        }

        Guid companyId;
        if (request.WarehouseId is { } warehouseId)
        {
            companyId = await db.Warehouses.Where(w => w.Id == warehouseId).Select(w => (Guid?)w.CompanyId).FirstOrDefaultAsync(ct)
                ?? throw new AppException("warehouse_not_found", MessageKeys.NotFound, 404);
        }
        else
        {
            companyId = await companies.ResolveAsync(ct);
        }

        var card = new AiCard(
            companyId,
            request.WarehouseId,
            request.Kind!,
            await policy.LevelForAsync(actionType, ct),
            title, signal, why,
            JsonSerializer.Serialize(facts, Json),
            actionType, paramsJson, editableJson,
            request.Entity?.EntityType?.Trim(), request.Entity?.EntityId,
            string.IsNullOrWhiteSpace(request.PreparedBy?.Kind) ? "Agent" : request.PreparedBy!.Kind.Trim(),
            string.IsNullOrWhiteSpace(request.PreparedBy?.Name) ? "unknown" : request.PreparedBy!.Name.Trim(),
            dedupeKey,
            request.ExpiresAt,
            currentUser.UserId);
        db.AiCards.Add(card);
        await db.SaveChangesAsync(ct);
        return new AiCardCreateResult((await MapAsync([card], null, ct))[0], Created: true);
    }

    public async Task<PagedResult<AiCardDto>> ListAsync(AiCardFilter filter, ClaimsPrincipal caller, CancellationToken ct = default)
    {
        EnsureEnabled();
        var page = Math.Max(1, filter.Page);
        var size = Math.Clamp(filter.PageSize, 1, 100);
        var q = db.AiCards.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(filter.Status)) q = q.Where(c => c.Status == filter.Status);
        if (!string.IsNullOrWhiteSpace(filter.Kind)) q = q.Where(c => c.Kind == filter.Kind);
        if (!string.IsNullOrWhiteSpace(filter.EntityType)) q = q.Where(c => c.EntityType == filter.EntityType);
        if (filter.EntityId.HasValue) q = q.Where(c => c.EntityId == filter.EntityId);
        if (filter.WarehouseId.HasValue) q = q.Where(c => c.WarehouseId == filter.WarehouseId);
        var total = await q.CountAsync(ct);
        var cards = await q.OrderByDescending(c => c.CreatedAt).Skip((page - 1) * size).Take(size).ToListAsync(ct);
        var mayDecide = await MayAsync(caller, AiPermissions.CardsDecide);
        return new PagedResult<AiCardDto>(await MapAsync(cards, mayDecide ? caller : null, ct), total, page, size);
    }

    public async Task<AiCardDto> GetAsync(Guid id, ClaimsPrincipal caller, CancellationToken ct = default)
    {
        EnsureEnabled();
        var card = await db.AiCards.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id, ct) ?? throw new AppException("card_not_found", MessageKeys.NotFound, 404);
        return (await MapAsync([card], await MayAsync(caller, AiPermissions.CardsDecide) ? caller : null, ct))[0];
    }

    public async Task<AiCardSummaryDto> SummaryAsync(Guid? warehouseId, CancellationToken ct = default)
    {
        EnsureEnabled();
        var q = db.AiCards.AsNoTracking();
        if (warehouseId.HasValue) q = q.Where(c => c.WarehouseId == warehouseId);
        var rows = await q.GroupBy(c => new { c.Status, c.Kind, c.Level }).Select(g => new { g.Key.Status, g.Key.Kind, g.Key.Level, Count = g.Count() }).ToListAsync(ct);
        var open = rows.Where(r => r.Status == AiCardStatuses.Open).ToList();
        return new AiCardSummaryDto(
            open.Sum(r => r.Count),
            open.GroupBy(r => r.Kind).ToDictionary(g => g.Key, g => g.Sum(r => r.Count)),
            open.GroupBy(r => r.Level).ToDictionary(g => g.Key, g => g.Sum(r => r.Count)),
            rows.GroupBy(r => r.Status).ToDictionary(g => g.Key, g => g.Sum(r => r.Count)));
    }

    public async Task<AiCardDto> DecideAsync(Guid id, DecideAiCardRequest request, ClaimsPrincipal caller, CancellationToken ct = default)
    {
        EnsureEnabled();
        var outcome = request.Outcome?.Trim() ?? string.Empty;
        if (!AiCardOutcomes.All.Contains(outcome)) throw AiProblems.InvalidContract("'outcome' must be Approve, Modify, Reject, Dismiss or Resolve.");
        if (request.Note?.Length > 1000) throw AiProblems.InvalidContract("'note' is longer than 1000 characters.");

        var card = await db.AiCards.FirstOrDefaultAsync(c => c.Id == id, ct) ?? throw new AppException("card_not_found", MessageKeys.NotFound, 404);
        if (!card.IsOpen || card.DecisionOutcome is not null) throw AiProblems.StaleCard();
        if (card.IsExpired(DateTime.UtcNow))
        {
            card.MarkExpired();
            await db.SaveChangesAsync(ct);
            throw AiProblems.StaleCard();
        }

        var allowed = AllowedOutcomes(card);
        if (!allowed.Contains(outcome))
        {
            if (card.Level == AiAuthorityLevels.HumanOnly && outcome is AiCardOutcomes.Approve or AiCardOutcomes.Modify)
                throw new AppException("human-only", MessageKeys.AiHumanOnly, 409);
            throw AiProblems.InvalidContract($"This card accepts: {string.Join(", ", allowed)}.");
        }

        var userId = currentUser.UserId;
        if (outcome is not (AiCardOutcomes.Approve or AiCardOutcomes.Modify))
        {
            card.RecordDecision(outcome, userId, request.Note?.Trim(), DateTime.UtcNow);
            await db.SaveChangesAsync(ct);
            return (await MapAsync([card], caller, ct))[0];
        }

        // Approve or Modify: the person needs the action's own permission too, and the backend checks everything again.
        var handler = handlers.Find(card.ActionType) ?? throw AiProblems.InvalidContract($"No handler for the action type '{card.ActionType}'.");
        if (!await MayAsync(caller, handler.Permission)) throw AiProblems.PermissionDenied();

        var unbacked = AiNumberGuard.UnbackedNumbers([card.TitleAr, card.TitleEn, card.SignalAr, card.SignalEn, card.WhyAr, card.WhyEn], FactValues(card));
        if (unbacked.Count > 0) throw AiProblems.InvalidContract($"Numbers in the text that are not in the facts: {string.Join(", ", unbacked)}.");

        var parameters = outcome == AiCardOutcomes.Modify ? Merge(card, request.Params) : JsonDocument.Parse(card.ActionParamsJson ?? "{}").RootElement;
        var problems = await handler.ValidateAsync(parameters, ct);
        if (problems.Count > 0) throw AiProblems.InvalidContract(string.Join(" ", problems));

        // Record the decision first: the row version lets only one person decide; a second click gets a conflict, not a second run.
        card.RecordDecision(outcome, userId, request.Note?.Trim(), DateTime.UtcNow);
        await db.SaveChangesAsync(ct);

        var executedJson = parameters.GetRawText();
        try
        {
            var result = await handler.ExecuteAsync(parameters, ct);
            card.MarkExecuted(executedJson, Truncate(result, 1000));
        }
        catch (AppException ex)
        {
            card.MarkFailed(executedJson, Truncate($"{ex.Code}: {ex.Message}", 1000));
        }
        await db.SaveChangesAsync(ct);
        return (await MapAsync([card], caller, ct))[0];
    }

    private static JsonElement Merge(AiCard card, JsonElement? edited)
    {
        if (edited is not { ValueKind: JsonValueKind.Object } changes) throw AiProblems.InvalidContract("Modify needs 'params' with the changed values.");
        var editable = JsonSerializer.Deserialize<List<string>>(card.EditableParamsJson ?? "[]", Json) ?? [];
        var merged = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(card.ActionParamsJson ?? "{}", Json) ?? [];
        foreach (var change in changes.EnumerateObject())
        {
            if (!editable.Contains(change.Name, StringComparer.Ordinal)) throw AiProblems.InvalidContract($"'{change.Name}' cannot be changed on this card.");
            merged[change.Name] = change.Value.Clone();
        }
        return JsonSerializer.SerializeToElement(merged, Json);
    }

    private static IReadOnlyList<string> AllowedOutcomes(AiCard card)
    {
        if (!card.IsOpen || card.DecisionOutcome is not null) return [];
        if (card.ActionType is null || card.Level == AiAuthorityLevels.HumanOnly) return [AiCardOutcomes.Dismiss, AiCardOutcomes.Resolve];
        var editable = JsonSerializer.Deserialize<List<string>>(card.EditableParamsJson ?? "[]", Json) ?? [];
        return editable.Count > 0
            ? [AiCardOutcomes.Approve, AiCardOutcomes.Modify, AiCardOutcomes.Reject, AiCardOutcomes.Dismiss]
            : [AiCardOutcomes.Approve, AiCardOutcomes.Reject, AiCardOutcomes.Dismiss];
    }

    private static IEnumerable<JsonElement> FactValues(AiCard card) =>
        (JsonSerializer.Deserialize<List<AiFactDto>>(card.FactsJson, Json) ?? []).Select(f => f.Value);

    /// <summary>Maps cards to DTOs with the display name of whoever decided them (one query for the page).</summary>
    private async Task<IReadOnlyList<AiCardDto>> MapAsync(IReadOnlyList<AiCard> cards, ClaimsPrincipal? decider, CancellationToken ct)
    {
        var ids = cards.Select(c => Guid.TryParse(c.DecidedByUserId, out var id) ? id : Guid.Empty).Where(id => id != Guid.Empty).Distinct().ToList();
        var names = ids.Count == 0
            ? new Dictionary<string, string>()
            : await db.Users.IgnoreQueryFilters().AsNoTracking().Where(u => ids.Contains(u.Id))
                .ToDictionaryAsync(u => u.Id.ToString(), u => u.DisplayName, StringComparer.OrdinalIgnoreCase, ct);
        return cards.Select(c => Map(c, decider, names)).ToList();
    }

    private static AiCardDto Map(AiCard c, ClaimsPrincipal? decider, IReadOnlyDictionary<string, string> names)
    {
        var editable = c.EditableParamsJson is null ? null : JsonSerializer.Deserialize<List<string>>(c.EditableParamsJson, Json);
        var action = c.ActionType is null ? null : new AiProposedActionDto(c.ActionType, JsonDocument.Parse(c.ActionParamsJson ?? "{}").RootElement, editable);
        var decision = c.DecisionOutcome is null ? null : new AiDecisionDto(c.DecisionOutcome, c.DecidedByUserId!,
            names.TryGetValue(c.DecidedByUserId ?? string.Empty, out var name) ? name : null, c.DecidedAt!.Value, c.DecisionNote,
            c.ExecutedParamsJson is null ? null : JsonDocument.Parse(c.ExecutedParamsJson).RootElement, c.ExecutionResult);
        return new AiCardDto(
            c.Id, c.Kind, c.Status, c.Level,
            new AiTextDto(c.TitleAr, c.TitleEn), new AiTextDto(c.SignalAr, c.SignalEn), new AiTextDto(c.WhyAr, c.WhyEn),
            JsonSerializer.Deserialize<List<AiFactDto>>(c.FactsJson, Json) ?? [],
            action,
            c.EntityType is null || c.EntityId is null ? null : new AiEntityRefDto(c.EntityType, c.EntityId.Value),
            new AiPreparedByDto(c.PreparedByKind, c.PreparedByName),
            c.DedupeKey, c.ExpiresAt, c.WarehouseId, c.CreatedAt, decision,
            decider is null ? [] : AllowedOutcomes(c));
    }

    private static AiText Text(AiTextDto? text, string field, int max, bool required)
    {
        var ar = text?.Ar?.Trim() ?? string.Empty;
        var en = text?.En?.Trim() ?? string.Empty;
        if (required && (ar.Length == 0 || en.Length == 0)) throw AiProblems.InvalidContract($"'{field}' needs both 'ar' and 'en'.");
        if (ar.Length > max || en.Length > max) throw AiProblems.InvalidContract($"'{field}' is longer than {max} characters.");
        return new AiText(ar, en);
    }

    private async Task<bool> MayAsync(ClaimsPrincipal caller, string permission) =>
        (await authorization.AuthorizeAsync(caller, resource: null, $"Permission:{permission}")).Succeeded;

    private void EnsureEnabled()
    {
        if (!options.Value.Enabled) throw AiProblems.Unavailable();
    }

    private static string? Truncate(string? text, int max) => text is null || text.Length <= max ? text : text[..max];
}

/// <summary>The authority level per action type (tasks20 T059). HumanOnly rows are locked; Auto only for notifications, reports and drafts.</summary>
public sealed class AiPolicyService(AppDbContext db, AiActionHandlerRegistry handlers) : IAiPolicyService
{
    public async Task<IReadOnlyList<AiPolicyEntryDto>> GetAsync(CancellationToken ct = default)
    {
        var rows = await db.AiPolicies.AsNoTracking().OrderBy(p => p.ActionType).ToListAsync(ct);
        return rows.Select(p => new AiPolicyEntryDto(p.ActionType, p.Level, p.IsLocked, handlers.Find(p.ActionType) is not null, handlers.Find(p.ActionType)?.Permission)).ToList();
    }

    public async Task<IReadOnlyList<AiPolicyEntryDto>> UpdateAsync(UpdateAiPolicyRequest request, CancellationToken ct = default)
    {
        if (request.Changes is null || request.Changes.Count == 0) throw AiProblems.InvalidContract("'changes' is empty.");
        foreach (var change in request.Changes)
        {
            var row = await db.AiPolicies.FirstOrDefaultAsync(p => p.ActionType == change.ActionType, ct)
                ?? throw new AppException("policy_not_found", MessageKeys.NotFound, 404);
            if (!AiAuthorityLevels.All.Contains(change.Level ?? string.Empty)) throw AiProblems.InvalidContract("'level' must be Auto, Confirm, Approve or HumanOnly.");
            if (row.IsLocked)
            {
                if (change.Level == row.Level) continue;
                throw new AppException("human-only", MessageKeys.AiHumanOnly, 409);
            }
            if (change.Level == AiAuthorityLevels.Auto && !AiPolicy.AutoAllowedFor(row.ActionType))
                throw AiProblems.InvalidContract($"Auto is allowed only for notifications, reports and drafts, not for '{row.ActionType}'.");
            row.ChangeLevel(change.Level!);
        }
        await db.SaveChangesAsync(ct);
        return await GetAsync(ct);
    }

    public async Task<string> LevelForAsync(string? actionType, CancellationToken ct = default)
    {
        if (actionType is null) return AiAuthorityLevels.Confirm;
        // An action type without a policy row needs the approver: the safest level that still lets a person act.
        return await db.AiPolicies.AsNoTracking().Where(p => p.ActionType == actionType).Select(p => p.Level).FirstOrDefaultAsync(ct)
            ?? AiAuthorityLevels.Approve;
    }
}
