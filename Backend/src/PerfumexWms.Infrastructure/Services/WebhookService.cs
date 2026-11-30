using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Integration;
using PerfumexWms.Domain.Integration;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>Real outbound webhooks with HMAC-SHA256 signatures (tasks20 T159). v1's publish only logged "Success" without sending.</summary>
public sealed class WebhookService(AppDbContext db, IHttpClientFactory httpFactory) : IWebhookService
{
    public const string HttpClientName = "webhooks";
    public const string SignatureHeader = "X-Perfumex-Signature";
    public static readonly string[] EventTypes = ["grn.completed", "dispatch.shipped", "adjustment.posted", "recall.opened", "webhook.test"];

    public async Task<WebhookCreatedDto> RegisterAsync(RegisterWebhookRequest request, CancellationToken ct = default)
    {
        if (!EventTypes.Contains(request.EventType) || request.EventType == "webhook.test")
            throw new AppException("webhook_event_unknown", "Unknown event type.", 400);
        if (!Uri.TryCreate(request.TargetUrl, UriKind.Absolute, out var uri) || (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp))
            throw new AppException("webhook_url_invalid", "The target must be an http or https URL.", 400);
        var secret = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
        var hook = new IntegrationWebhook { EventType = request.EventType, TargetUrl = uri.ToString(), SecretToken = secret, IsActive = true };
        db.IntegrationWebhooks.Add(hook);
        await db.SaveChangesAsync(ct);
        return new WebhookCreatedDto(hook.Id, hook.EventType, hook.TargetUrl, secret);
    }

    public async Task<IReadOnlyList<WebhookDto>> ListAsync(CancellationToken ct = default) =>
        await db.IntegrationWebhooks.AsNoTracking().OrderBy(w => w.EventType)
            .Select(w => new WebhookDto(w.Id, w.EventType, w.TargetUrl, w.IsActive)).ToListAsync(ct);

    public async Task DeactivateAsync(Guid id, CancellationToken ct = default)
    {
        var hook = await db.IntegrationWebhooks.FirstOrDefaultAsync(w => w.Id == id, ct) ?? throw new NotFoundException("Webhook", id);
        hook.IsActive = false;
        await db.SaveChangesAsync(ct);
    }

    public async Task<WebhookDeliveryDto> TestAsync(Guid id, CancellationToken ct = default)
    {
        var hook = await db.IntegrationWebhooks.FirstOrDefaultAsync(w => w.Id == id, ct) ?? throw new NotFoundException("Webhook", id);
        var payload = JsonSerializer.Serialize(new { test = true, webhookId = hook.Id, sentAt = DateTime.UtcNow });
        return await DeliverAsync(hook, "webhook.test", payload, ct);
    }

    public async Task<IReadOnlyList<WebhookDeliveryDto>> PublishAsync(string eventType, string payloadJson, CancellationToken ct = default)
    {
        var hooks = await db.IntegrationWebhooks.Where(w => w.IsActive && w.EventType == eventType).ToListAsync(ct);
        var results = new List<WebhookDeliveryDto>();
        foreach (var hook in hooks)
            results.Add(await DeliverAsync(hook, eventType, payloadJson, ct));
        return results;
    }

    public static string Sign(string secret, string body) =>
        "sha256=" + Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(body))).ToLowerInvariant();

    private async Task<WebhookDeliveryDto> DeliverAsync(IntegrationWebhook hook, string eventType, string payloadJson, CancellationToken ct)
    {
        var body = JsonSerializer.Serialize(new { eventType, occurredAt = DateTime.UtcNow, data = JsonDocument.Parse(payloadJson).RootElement });
        var msg = new IntegrationMessage { Direction = MessageDirection.Outbound, MessageType = eventType, Payload = body, Status = MessageStatus.Processing };
        int? status = null;
        string? error = null;
        try
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, hook.TargetUrl) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
            req.Headers.Add(SignatureHeader, Sign(hook.SecretToken, body));
            req.Headers.Add("X-Perfumex-Event", eventType);
            using var res = await httpFactory.CreateClient(HttpClientName).SendAsync(req, ct);
            status = (int)res.StatusCode;
            if (!res.IsSuccessStatusCode) error = $"HTTP {status}";
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            error = ex.GetType().Name;
        }
        msg.Status = error == null ? MessageStatus.Success : MessageStatus.Failed;
        msg.ErrorMessage = error;
        msg.ProcessedAt = DateTime.UtcNow;
        db.IntegrationMessages.Add(msg);
        await db.SaveChangesAsync(ct);
        return new WebhookDeliveryDto(hook.Id, eventType, error == null, status, error, msg.Id);
    }
}
