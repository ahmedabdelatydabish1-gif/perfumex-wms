namespace PerfumexWms.Api.Ai;

/// <summary>An error the user can read: missing configuration, an unsafe query or a failed provider call.</summary>
public sealed class AiAssistantException(string message, int statusCode = 422) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
}
