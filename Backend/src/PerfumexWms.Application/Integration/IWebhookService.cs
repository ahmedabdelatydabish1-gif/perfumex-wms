namespace PerfumexWms.Application.Integration;

/// <summary>
/// Outbound webhooks (tasks20 T159, F80): each delivery is an HTTP POST signed with HMAC-SHA256 of the body using the webhook's
/// secret (header X-Perfumex-Signature: sha256=hex), and its result is logged as an integration message.
/// </summary>
public interface IWebhookService
{
    Task<WebhookCreatedDto> RegisterAsync(RegisterWebhookRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<WebhookDto>> ListAsync(CancellationToken ct = default);
    Task DeactivateAsync(Guid id, CancellationToken ct = default);
    /// <summary>Sends a signed webhook.test event to one webhook and reports what came back.</summary>
    Task<WebhookDeliveryDto> TestAsync(Guid id, CancellationToken ct = default);
    /// <summary>Delivers an event to every active webhook subscribed to it.</summary>
    Task<IReadOnlyList<WebhookDeliveryDto>> PublishAsync(string eventType, string payloadJson, CancellationToken ct = default);
}

public sealed record RegisterWebhookRequest(string EventType, string TargetUrl);
public sealed record WebhookDto(Guid Id, string EventType, string TargetUrl, bool IsActive);
/// <summary>The secret is shown once, at registration.</summary>
public sealed record WebhookCreatedDto(Guid Id, string EventType, string TargetUrl, string Secret);
public sealed record WebhookDeliveryDto(Guid WebhookId, string EventType, bool Delivered, int? HttpStatus, string? Error, Guid MessageId);
