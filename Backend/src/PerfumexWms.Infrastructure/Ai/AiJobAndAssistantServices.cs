using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Ai;

/// <summary>
/// POST /api/v1/ai/jobs/{name}/run (tasks20 T096, T102): asks the ai-service to run an agent job for one warehouse. The ai-service
/// signs in as svc-ai, reads through the tools and proposes through cards; this service only checks the job and the caller's
/// access to the warehouse, and passes the answer on. In mock mode no cards are made.
/// </summary>
public sealed class AiJobService(AppDbContext db, IAiServiceClient client, IOptions<AiFeaturesOptions> options) : IAiJobService
{
    public async Task<AiJobRunDto> RunAsync(string name, RunAiJobRequest request, CancellationToken ct = default)
    {
        if (!options.Value.Enabled) throw AiProblems.Unavailable();
        if (!AiJobs.All.Contains(name)) throw new AppException("job_not_found", MessageKeys.NotFound, 404);
        if (!AiJobs.Built.Contains(name)) throw AiProblems.InvalidContract($"The job '{name}' is not built yet.");
        var warehouseId = request.WarehouseId ?? throw AiProblems.InvalidContract("'warehouseId' is required.");
        // The data scope of AppDbContext applies: a warehouse the caller cannot see is not found.
        if (!await db.Warehouses.AsNoTracking().AnyAsync(w => w.Id == warehouseId, ct))
            throw new AppException("warehouse_not_found", MessageKeys.NotFound, 404);

        var answer = await client.PostAsync($"/jobs/{name}", new { warehouseId }, userToken: null, ct);
        if (answer.ValueKind != JsonValueKind.Object) throw AiProblems.InvalidContract("The job answer is not an object.");
        return new AiJobRunDto(
            name,
            AiJson.String(answer, "mode") ?? client.Mode,
            warehouseId,
            AiJson.Guids(answer, "cardIds"),
            AiJson.Int(answer, "created"),
            AiJson.Int(answer, "existing"),
            AiJson.Int(answer, "skipped"),
            AiJson.Strings(answer, "notes"));
    }
}

/// <summary>
/// POST /api/v1/ai/assistant/ask (CP-6, tasks20 T105 to T109). The assistant reads and answers; it never writes. The ai-service
/// gets a 10-minute AI token of the caller, so every tool it calls checks this user's own permissions and data scope. The answer
/// comes back with the facts it used, and the number guard refuses an answer that states a number no tool returned.
/// </summary>
public sealed class AiAssistantService(
    IAiServiceClient client,
    TokenService tokens,
    IOptions<AiFeaturesOptions> options,
    ILogger<AiAssistantService> logger) : IAiAssistantService
{
    private const int MaxMessage = 2000;
    private const int MaxHistory = 20;

    public async Task<AiAskResultDto> AskAsync(AskAiAssistantRequest request, ClaimsPrincipal caller, CancellationToken ct = default)
    {
        if (!options.Value.Enabled) throw AiProblems.Unavailable();
        var message = request.Message?.Trim() ?? string.Empty;
        if (message.Length is 0 or > MaxMessage) throw AiProblems.InvalidContract($"'message' must be 1 to {MaxMessage} characters.");
        var locale = string.IsNullOrWhiteSpace(request.Locale) ? "en" : request.Locale.Trim().ToLowerInvariant();
        if (locale is not ("ar" or "en")) throw AiProblems.InvalidContract("'locale' must be ar or en.");
        var history = (request.History ?? []).TakeLast(MaxHistory).ToList();
        if (history.Any(t => t.Role is not ("user" or "assistant") || string.IsNullOrEmpty(t.Text) || t.Text.Length > MaxMessage))
            throw AiProblems.InvalidContract("Each history turn needs a role (user or assistant) and a text of at most 2000 characters.");
        if (request.Context is { } context && context.ValueKind is not (JsonValueKind.Object or JsonValueKind.Null or JsonValueKind.Undefined))
            throw AiProblems.InvalidContract("'context' must be an object.");

        var token = tokens.CreateAiDelegationToken(caller);
        var body = new
        {
            message,
            locale,
            history = history.Select(t => new { role = t.Role, text = t.Text }),
            context = request.Context is { ValueKind: JsonValueKind.Object } c ? c : (JsonElement?)null,
        };
        var answer = await client.PostAsync("/agent/ask", body, token, ct);
        if (answer.ValueKind != JsonValueKind.Object || AiJson.String(answer, "answer") is not { Length: > 0 } text)
            throw AiProblems.InvalidContract("The assistant's answer has no text.");

        var facts = AiJson.Facts(answer);
        var unbacked = AiNumberGuard.UnbackedNumbers([text], facts.Select(f => f.Value));
        if (unbacked.Count > 0)
        {
            logger.LogWarning("Assistant answer refused by the number guard: {Numbers}", string.Join(", ", unbacked));
            throw AiProblems.InvalidContract($"The answer stated numbers that no tool returned: {string.Join(", ", unbacked)}.");
        }

        return new AiAskResultDto(
            text,
            facts,
            AiJson.Objects(answer, "citations").Select(o => new AiCitationDto(AiJson.String(o, "tool") ?? "unknown", AiJson.Date(o, "asOf"), AiJson.String(o, "label"))).ToList(),
            AiJson.Objects(answer, "toolCalls").Select(o => new AiToolCallInfoDto(AiJson.String(o, "tool") ?? "unknown", AiJson.String(o, "outcome") ?? "Ok")).ToList(),
            AiJson.Guids(answer, "cardIds"),
            AiJson.String(answer, "mode") ?? client.Mode);
    }
}

/// <summary>Tolerant readers for the ai-service's JSON answers: a missing field is empty, a field of the wrong type is invalid-contract.</summary>
internal static class AiJson
{
    public static string? String(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) ? v.ValueKind switch
        {
            JsonValueKind.String => v.GetString(),
            JsonValueKind.Null or JsonValueKind.Undefined => null,
            _ => throw AiProblems.InvalidContract($"'{name}' must be text."),
        } : null;

    public static int Int(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var n) ? n : 0;

    public static DateTime? Date(JsonElement o, string name) =>
        String(o, name) is { } text && DateTime.TryParse(text, System.Globalization.CultureInfo.InvariantCulture,
            System.Globalization.DateTimeStyles.AdjustToUniversal | System.Globalization.DateTimeStyles.AssumeUniversal, out var d) ? d : null;

    public static IReadOnlyList<JsonElement> Objects(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Array ? v.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.Object).Select(x => x.Clone()).ToList() : [];

    public static IReadOnlyList<string> Strings(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Array ? v.EnumerateArray().Where(x => x.ValueKind == JsonValueKind.String).Select(x => x.GetString()!).ToList() : [];

    public static IReadOnlyList<Guid> Guids(JsonElement o, string name) =>
        Strings(o, name).Select(s => System.Guid.TryParse(s, out var id) ? id : throw AiProblems.InvalidContract($"'{name}' must hold GUIDs.")).ToList();

    public static IReadOnlyList<AiFactDto> Facts(JsonElement o) =>
        Objects(o, "facts").Select(f => new AiFactDto(
            String(f, "key") ?? throw AiProblems.InvalidContract("Every fact needs a key."),
            f.TryGetProperty("value", out var value) ? value.Clone() : default,
            String(f, "unit"),
            String(f, "tool"))).ToList();
}
