using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace PerfumexWms.Api.Ai;

/// <summary>Minimal client for Groq's OpenAI-compatible chat completions endpoint.</summary>
public sealed class GroqClient(HttpClient http, IOptions<GroqOptions> options, ILogger<GroqClient> logger)
{
    private const string DefaultModel = "openai/gpt-oss-20b";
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
        if (string.IsNullOrWhiteSpace(_options.ApiKey))
        {
            logger.LogWarning("AI assistant is unavailable because Groq:ApiKey is not configured. Set the Groq__ApiKey environment variable on the API host.");
            throw new AiAssistantException("The AI assistant is not configured yet. An administrator must set the Groq__ApiKey secret on the API host.", 503);
        }

        var model = ResolveModel(_options.Model);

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
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ApiKey);
        request.Headers.UserAgent.ParseAdd("PerfumexWms/1.0");

        HttpResponseMessage response;
        try
        {
            response = await http.SendAsync(request, cancellationToken);
        }
        catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(ex, "AI provider request timed out.");
            throw new AiAssistantException("The AI provider did not respond in time. Please retry shortly.", 503);
        }
        catch (HttpRequestException ex)
        {
            logger.LogWarning(ex, "AI provider could not be reached.");
            throw new AiAssistantException("The AI provider is temporarily unreachable. Check the API host's outbound network access and retry.", 503);
        }

        using (response)
        {
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning("AI provider rejected the request with HTTP status {StatusCode}. Details: {Body}", (int)response.StatusCode, body);
                if ((int)response.StatusCode == 413 || body.Contains("rate_limit_exceeded"))
                {
                    throw new AiAssistantException("The AI assistant request exceeded rate limits. Please retry in a few seconds.", 503);
                }
                throw new AiAssistantException($"The AI provider rejected the request ({(int)response.StatusCode}): {body}", 502);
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
