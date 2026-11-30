using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Ai;

namespace PerfumexWms.Infrastructure.Ai;

/// <summary>Calls the ai-service over HTTP with X-Service-Key. Down or failing: ai-unavailable; too slow: ai-timeout.</summary>
public sealed class HttpAiServiceClient(HttpClient http, IOptions<AiFeaturesOptions> options, ILogger<HttpAiServiceClient> logger) : IAiServiceClient
{
    private readonly AiFeaturesOptions _options = options.Value;

    public string Mode => AiFeaturesOptions.ProviderReal;

    public async Task<bool> IsHealthyAsync(CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(_options.ServiceUrl)) return false;
        try
        {
            using var response = await http.GetAsync(Url("/health"), ct);
            return response.IsSuccessStatusCode;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            return false;
        }
    }

    public async Task<JsonElement> PostAsync(string path, object body, string? userToken, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(_options.ServiceUrl) || string.IsNullOrWhiteSpace(_options.ServiceKey))
        {
            logger.LogWarning("AiFeatures:Provider is real but ServiceUrl or ServiceKey is not set.");
            throw AiProblems.Unavailable();
        }

        using var request = new HttpRequestMessage(HttpMethod.Post, Url(path)) { Content = JsonContent.Create(body) };
        request.Headers.Add("X-Service-Key", _options.ServiceKey);
        if (!string.IsNullOrWhiteSpace(userToken)) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", userToken);
        try
        {
            using var response = await http.SendAsync(request, ct);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning("ai-service {Path} answered {Status}.", path, (int)response.StatusCode);
                throw AiProblems.Unavailable();
            }
            return await response.Content.ReadFromJsonAsync<JsonElement>(cancellationToken: ct);
        }
        catch (TaskCanceledException) when (!ct.IsCancellationRequested)
        {
            throw AiProblems.Timeout();
        }
        catch (HttpRequestException ex)
        {
            logger.LogWarning(ex, "ai-service {Path} is not reachable.", path);
            throw AiProblems.Unavailable();
        }
    }

    private Uri Url(string path) => new(new Uri(_options.ServiceUrl!.TrimEnd('/') + "/"), path.TrimStart('/'));
}

/// <summary>
/// Stands in for the ai-service (AiFeatures:Provider = mock): fixed answers marked "mode": "mock", so each side can be built
/// and demonstrated without the other. It never invents business numbers: answers carry no data.
/// </summary>
public sealed class MockAiServiceClient : IAiServiceClient
{
    public string Mode => AiFeaturesOptions.ProviderMock;

    public Task<bool> IsHealthyAsync(CancellationToken ct = default) => Task.FromResult(true);

    public Task<JsonElement> PostAsync(string path, object body, string? userToken, CancellationToken ct = default)
    {
        var request = JsonSerializer.SerializeToElement(body, new JsonSerializerOptions(JsonSerializerDefaults.Web));
        var arabic = request.ValueKind == JsonValueKind.Object && request.TryGetProperty("locale", out var locale) && locale.ValueKind == JsonValueKind.String && locale.GetString() == "ar";
        object answer = path.TrimStart('/').Split('/')[0] switch
        {
            "agent" => new
            {
                mode = "mock",
                answer = arabic ? "وضع المحاكاة: خدمة الذكاء الاصطناعي غير موصولة، فلم تُقرأ أي بيانات." : "Mock mode: the AI service is not connected, so no data was read.",
                facts = Array.Empty<object>(), citations = Array.Empty<object>(), toolCalls = Array.Empty<object>(), cardIds = Array.Empty<Guid>(),
            },
            "extract" => new { mode = "mock", draft = (object?)null, confidence = 0.0, fields = Array.Empty<object>() },
            "plan" => new { mode = "mock", plan = (object?)null, violations = Array.Empty<object>() },
            "vision" => new { mode = "mock", events = Array.Empty<object>() },
            "pack" => new { mode = "mock", verdict = "person-check", match = (string?)null, status = "unsure" },
            "jobs" => new { mode = "mock", cardIds = Array.Empty<Guid>(), created = 0, existing = 0, skipped = 0, notes = new[] { "Mock mode: the ai-service is not connected, so no cards were made." } },
            _ => new { mode = "mock" },
        };
        return Task.FromResult(JsonSerializer.SerializeToElement(answer));
    }
}
