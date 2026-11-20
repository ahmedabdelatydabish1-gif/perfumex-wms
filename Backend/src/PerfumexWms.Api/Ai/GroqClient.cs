using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace PerfumexWms.Api.Ai;

/// <summary>Minimal client for Groq's OpenAI-compatible chat completions endpoint.</summary>
public sealed class GroqClient(HttpClient http, IOptions<GroqOptions> options)
{
    private readonly GroqOptions _options = options.Value;

    public async Task<string> CompleteAsync(string system, string user, int maxTokens, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(_options.ApiKey))
            throw new AiAssistantException("The AI assistant is not configured yet. Set Groq:ApiKey on the server.", 503);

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

        using var response = await http.SendAsync(request, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new AiAssistantException($"The AI provider rejected the request ({(int)response.StatusCode}).", 502);

        using var document = JsonDocument.Parse(body);
        var content = document.RootElement.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString();
        return content ?? string.Empty;
    }
}
