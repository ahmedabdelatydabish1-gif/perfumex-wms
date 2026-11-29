using System.Diagnostics;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Domain.Ai;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Ai;

/// <summary>
/// The ai-tools registry and runner (CP-1, tasks20 T061 to T063). A tool runs only when the caller holds the tool's permission,
/// checked with the same policy as the [HasPermission] attribute of the screen's endpoint. Every call is logged: who, when, tool,
/// a hash of the parameters and the outcome, in its own database scope so a failed tool is logged too.
/// </summary>
public sealed class AiToolRunner(
    IEnumerable<IAiTool> tools,
    IAuthorizationService authorization,
    IServiceScopeFactory scopes,
    IHttpContextAccessor http,
    IOptions<AiFeaturesOptions> options,
    ILogger<AiToolRunner> logger)
{
    private readonly Dictionary<string, IAiTool> _tools = tools.ToDictionary(t => t.Name, StringComparer.Ordinal);

    public IReadOnlyCollection<IAiTool> All => _tools.Values;

    /// <summary>The tools the caller may run. The ai-service builds its tool list from this.</summary>
    public async Task<IReadOnlyList<AiToolDescriptor>> ListAsync(ClaimsPrincipal caller)
    {
        EnsureEnabled();
        var result = new List<AiToolDescriptor>();
        foreach (var tool in _tools.Values.OrderBy(t => t.Name, StringComparer.Ordinal))
        {
            if (await MayRunAsync(caller, tool))
                result.Add(new AiToolDescriptor(tool.Name, tool.Level, tool.Permission, tool.Description, tool.Parameters));
        }
        return result;
    }

    public async Task<AiToolResult> RunAsync(string name, JsonElement args, ClaimsPrincipal caller, CancellationToken ct)
    {
        EnsureEnabled();
        var started = Stopwatch.StartNew();
        var raw = args.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null ? "{}" : args.GetRawText();
        var root = args.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null ? JsonDocument.Parse("{}").RootElement : args;
        if (!_tools.TryGetValue(name, out var tool))
        {
            await LogAsync(caller, name, raw, "NotFound", started);
            throw new AppException("tool_not_found", Application.Localization.MessageKeys.NotFound, 404);
        }

        if (!await MayRunAsync(caller, tool))
        {
            await LogAsync(caller, name, raw, "Denied", started);
            throw AiProblems.PermissionDenied();
        }

        if (root.ValueKind != JsonValueKind.Object)
        {
            await LogAsync(caller, name, raw, "Invalid", started);
            throw AiProblems.InvalidContract("The arguments must be a JSON object.");
        }

        try
        {
            var data = await tool.RunAsync(new AiToolArguments(root), ct);
            await LogAsync(caller, name, raw, "Ok", started);
            return new AiToolResult(tool.Name, data, DateTime.UtcNow);
        }
        catch (AppException ex)
        {
            await LogAsync(caller, name, raw, ex.Code == "invalid-contract" ? "Invalid" : ex.StatusCode == 404 ? "NotFound" : "Error", started);
            throw;
        }
        catch (Exception)
        {
            await LogAsync(caller, name, raw, "Error", started);
            throw;
        }
    }

    private async Task<bool> MayRunAsync(ClaimsPrincipal caller, IAiTool tool) =>
        (await authorization.AuthorizeAsync(caller, resource: null, $"Permission:{tool.Permission}")).Succeeded;

    private void EnsureEnabled()
    {
        if (!options.Value.Enabled) throw AiProblems.Unavailable();
    }

    public static string HashParameters(string raw) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw)));

    private async Task LogAsync(ClaimsPrincipal caller, string tool, string raw, string outcome, Stopwatch started)
    {
        var userId = caller.FindFirst("sub")?.Value ?? "anonymous";
        var delegated = string.Equals(caller.FindFirst(TokenService.AiDelegatedClaim)?.Value, "true", StringComparison.Ordinal);
        var hash = HashParameters(raw);
        var ms = (int)started.ElapsedMilliseconds;
        var correlationId = http.HttpContext?.Response.Headers["X-Correlation-Id"].ToString() is { Length: > 0 } header ? header : http.HttpContext?.TraceIdentifier;
        logger.LogInformation("AI tool {Tool} by {UserId} (delegated {Delegated}): {Outcome} in {Ms} ms, params {ParamsHash}", tool, userId, delegated, outcome, ms, hash);
        try
        {
            using var scope = scopes.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.AiToolCalls.Add(new AiToolCall(userId, delegated, tool.Length > 100 ? tool[..100] : tool, hash, outcome, ms, correlationId, DateTime.UtcNow));
            await db.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            // The log line above is written already; a failed audit row must not hide the tool's own result or error.
            logger.LogWarning(ex, "Could not store the AI tool call log row for {Tool}.", tool);
        }
    }
}
