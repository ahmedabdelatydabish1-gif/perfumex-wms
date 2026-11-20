using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace PerfumexWms.Api.Ai;

/// <summary>Minimal client for Groq's OpenAI-compatible chat completions endpoint.</summary>
public sealed class GroqClient(HttpClient http, IOptions<GroqOptions> options, ILogger<GroqClient> logger)
{
    private readonly GroqOptions _options = options.Value;

    public async Task<string> CompleteAsync(string system, string user, int maxTokens, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(_options.ApiKey))
        {
            logger.LogWarning("AI assistant is unavailable because Groq:ApiKey is not configured. Set the Groq__ApiKey environment variable on the API host.");
            throw new AiAssistantException("The AI assistant is not configured yet. An administrator must set the Groq__ApiKey secret on the API host.", 503);
        }

        using var request = new HttpRequestMessage(HttpMethod.Post, _options.Endpoint)
        {
            Content = JsonContent.Create(new
            {
                model = _options.Model,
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
                throw new AiAssistantException($"The AI provider rejected the request ({(int)response.StatusCode}): {body}", 502);
            }

            using var document = JsonDocument.Parse(body);
            var content = document.RootElement.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString();
            return content ?? string.Empty;
        }
    }
}
