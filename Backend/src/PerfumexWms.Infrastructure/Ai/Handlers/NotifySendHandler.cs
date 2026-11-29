using System.Text.Json;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Notifications;
using PerfumexWms.Domain.Notifications;

namespace PerfumexWms.Infrastructure.Ai.Handlers;

/// <summary>
/// notify.send: sends an in-app notification through the notification service. Params: { title, message, severity?, userId? }
/// (no userId: everyone who sees broadcast notifications). Default level Auto; the person needs Notification.Create to approve it.
/// </summary>
public sealed class NotifySendHandler(INotificationService notifications) : IAiActionHandler
{
    public string ActionType => "notify.send";
    public string Permission => "Notification.Create";

    public Task<IReadOnlyList<string>> ValidateAsync(JsonElement parameters, CancellationToken ct)
    {
        var problems = new List<string>();
        var title = Read(parameters, "title");
        var message = Read(parameters, "message");
        if (string.IsNullOrWhiteSpace(title) || title.Length > 200) problems.Add("'title' is required (at most 200 characters).");
        if (string.IsNullOrWhiteSpace(message) || message.Length > 2000) problems.Add("'message' is required (at most 2000 characters).");
        if (Read(parameters, "severity") is { } severity && !Enum.TryParse<NotificationSeverity>(severity, ignoreCase: true, out _))
            problems.Add("'severity' is not a known severity.");
        if (Read(parameters, "userId") is { } userId && !Guid.TryParse(userId, out _)) problems.Add("'userId' must be a GUID.");
        return Task.FromResult<IReadOnlyList<string>>(problems);
    }

    public async Task<string> ExecuteAsync(JsonElement parameters, CancellationToken ct)
    {
        var severity = Read(parameters, "severity") is { } text && Enum.TryParse<NotificationSeverity>(text, ignoreCase: true, out var parsed) ? parsed : NotificationSeverity.Info;
        var userId = Read(parameters, "userId") is { } id ? Guid.Parse(id) : Guid.Empty;
        var sent = await notifications.SendNotificationAsync(new SendNotificationDto(userId, Read(parameters, "title")!, Read(parameters, "message")!, "AiCard", severity), ct);
        return $"Notification {sent.Id} sent.";
    }

    private static string? Read(JsonElement parameters, string name) =>
        parameters.ValueKind == JsonValueKind.Object && parameters.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;
}
