using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace PerfumexWms.Api.Ai;

/// <summary>Minimal client for Groq's OpenAI-compatible chat completions endpoint with automatic model fallback.</summary>
public sealed class GroqClient(HttpClient http, IOptions<GroqOptions> options, ILogger<GroqClient> logger)
{
    private const string DefaultModel = "openai/gpt-oss-20b";
    private static readonly string[] FallbackModels = ["qwen/qwen3.8-27b", "openai/gpt-oss-120b"];
    private static readonly HashSet<string> DeprecatedModels = new(StringComparer.OrdinalIgnoreCase)
    {
        "llama-3.1-8b-instant",
        "llama-3.3-70b-versatile",
        "llama3-8b-8192",
        "llama3-70b-8192",
        "mixtral-8x7b-32768",
        "gemma-7b-it",
        "gemma2-9b-it"
    };

    private readonly GroqOptions _options = options.Value;

    public async Task<string> CompleteAsync(string system, string user, int maxTokens, CancellationToken cancellationToken)
    {
        var apiKey = !string.IsNullOrWhiteSpace(_options.ApiKey)
            ? _options.ApiKey
            : Environment.GetEnvironmentVariable("Groq__ApiKey") ?? Environment.GetEnvironmentVariable("GROQ_API_KEY");

        if (string.IsNullOrWhiteSpace(apiKey))
        {
            logger.LogWarning("AI assistant is unavailable because Groq:ApiKey is not configured. Set the Groq__ApiKey environment variable on the API host.");
            throw new AiAssistantException("The AI assistant is not configured yet. An administrator must set the Groq__ApiKey secret on the API host.", 503);
        }

        var primaryModel = ResolveModel(_options.Model);
        var modelsToTry = new List<string> { primaryModel };
        foreach (var fb in FallbackModels)
        {
            if (!modelsToTry.Contains(fb, StringComparer.OrdinalIgnoreCase))
                modelsToTry.Add(fb);
        }

        string? lastError = null;
        int lastStatusCode = 503;

        foreach (var model in modelsToTry)
        {
            try
            {
                using var request = new HttpRequestMessage(HttpMethod.Post, _options.Endpoint)
                {
                    Content = JsonContent.Create(new
                    {
                        model,
                        temperature = 0,
                        max_tokens = maxTokens,
                        messages = new[]
                        {
                            new { role = "system", content = system },
                            new { role = "user", content = user },
                        },
                    }),
                };
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
                request.Headers.UserAgent.ParseAdd("PerfumexWms/1.0");

                var response = await http.SendAsync(request, cancellationToken);
                using (response)
                {
                    var body = await response.Content.ReadAsStringAsync(cancellationToken);
                    if (!response.IsSuccessStatusCode)
                    {
                        logger.LogWarning("AI provider model '{Model}' returned HTTP {StatusCode}: {Body}", model, (int)response.StatusCode, body);
                        lastStatusCode = (int)response.StatusCode;
                        lastError = body;
                        continue; // Try next fallback model
                    }

                    using var document = JsonDocument.Parse(body);
                    var choices = document.RootElement.GetProperty("choices");
                    if (choices.GetArrayLength() == 0)
                        return string.Empty;

                    var messageElement = choices[0].GetProperty("message");
                    var content = messageElement.TryGetProperty("content", out var cProp) ? cProp.GetString() : null;
                    if (string.IsNullOrWhiteSpace(content) && messageElement.TryGetProperty("reasoning", out var rProp))
                    {
                        content = rProp.GetString();
                    }

                    return content ?? string.Empty;
                }
            }
            catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested)
            {
                logger.LogWarning(ex, "AI provider request timed out with model '{Model}'.", model);
                lastError = "The AI provider did not respond in time.";
                lastStatusCode = 503;
            }
            catch (HttpRequestException ex)
            {
                logger.LogWarning(ex, "AI provider could not be reached with model '{Model}'.", model);
                lastError = "The AI provider is temporarily unreachable. Check network connectivity.";
                lastStatusCode = 503;
            }
        }

        throw new AiAssistantException(lastError ?? "The AI provider is temporarily unavailable. Please retry shortly.", lastStatusCode == 503 || lastStatusCode == 429 ? 503 : 502);
    }

    private string ResolveModel(string? configuredModel)
    {
        if (string.IsNullOrWhiteSpace(configuredModel) || DeprecatedModels.Contains(configuredModel.Trim()))
        {
            if (!string.IsNullOrWhiteSpace(configuredModel) && DeprecatedModels.Contains(configuredModel.Trim()))
            {
                logger.LogInformation("Configured Groq model '{ConfiguredModel}' is deprecated or retired. Automatically routing to '{DefaultModel}'.", configuredModel, DefaultModel);
            }
            return DefaultModel;
        }

        return configuredModel.Trim();
    }
}
