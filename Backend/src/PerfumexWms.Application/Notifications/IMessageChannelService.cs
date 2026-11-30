namespace PerfumexWms.Application.Notifications;

/// <summary>
/// The notification manager's outside channels (tasks20 T201, F67): e-mail is real (SMTP, configured under Email:*; when it is not
/// configured nothing is sent and the result says so), WhatsApp is simulated (logged only, labelled Simulated).
/// </summary>
public interface IMessageChannelService
{
    Task<MessageSendResultDto> SendEmailAsync(Guid userId, string subject, string body, CancellationToken ct = default);
    Task<MessageSendResultDto> SendWhatsAppAsync(Guid userId, string text, CancellationToken ct = default);
}

public sealed record MessageSendResultDto(string Channel, string Mode, bool Sent, string? To, string? Error);
public sealed record SendMessageRequest(Guid UserId, string Channel, string? Subject, string Body);
