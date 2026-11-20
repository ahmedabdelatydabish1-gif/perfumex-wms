namespace PerfumexWms.Api.Ai;

/// <summary>Settings for the AI assistant. The key comes from Groq:ApiKey or the Groq__ApiKey environment variable, never from source.</summary>
public sealed class GroqOptions
{
    public const string SectionName = "Groq";

    public string ApiKey { get; set; } = string.Empty;

    public string Model { get; set; } = "llama-3.1-8b-instant";

    public string Endpoint { get; set; } = "https://api.groq.com/openai/v1/chat/completions";

    public int MaxRows { get; set; } = 200;
}
