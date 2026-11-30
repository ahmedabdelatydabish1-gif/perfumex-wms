using System.Net;
using System.Net.Mail;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using PerfumexWms.Application.Notifications;
using PerfumexWms.Domain.Integration;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// E-mail through SMTP (Email:Host, Email:Port, Email:From, Email:User, Email:Password in user secrets, never in git); WhatsApp is
/// <c>Simulated</c>: the message is logged as an integration message and nothing leaves the system (tasks20 T201).
/// </summary>
public sealed class MessageChannelService(AppDbContext db, IConfiguration configuration, ILogger<MessageChannelService> logger) : IMessageChannelService
{
    public async Task<MessageSendResultDto> SendEmailAsync(Guid userId, string subject, string body, CancellationToken ct = default)
    {
        var email = await db.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => u.Email).FirstOrDefaultAsync(ct);
        if (string.IsNullOrWhiteSpace(email)) return new MessageSendResultDto("Email", "Real", false, null, "The user has no e-mail address.");
        var host = configuration["Email:Host"];
        var from = configuration["Email:From"];
        if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(from))
            return new MessageSendResultDto("Email", "Real", false, email, "E-mail is not configured (Email:Host, Email:From); nothing was sent.");
        try
        {
            using var client = new SmtpClient(host, int.TryParse(configuration["Email:Port"], out var port) ? port : 587) { EnableSsl = configuration.GetValue("Email:EnableSsl", true) };
            if (configuration["Email:User"] is { Length: > 0 } smtpUser)
                client.Credentials = new NetworkCredential(smtpUser, configuration["Email:Password"]);
            using var message = new MailMessage(from, email, subject, body);
            await client.SendMailAsync(message, ct);
            return new MessageSendResultDto("Email", "Real", true, email, null);
        }
        catch (SmtpException ex)
        {
            logger.LogWarning(ex, "E-mail to user {UserId} failed.", userId);
            return new MessageSendResultDto("Email", "Real", false, email, ex.StatusCode.ToString());
        }
    }

    public async Task<MessageSendResultDto> SendWhatsAppAsync(Guid userId, string text, CancellationToken ct = default)
    {
        db.IntegrationMessages.Add(new IntegrationMessage
        {
            Direction = MessageDirection.Outbound,
            MessageType = "Simulated.WhatsApp",
            Payload = System.Text.Json.JsonSerializer.Serialize(new { userId, text }),
            Status = MessageStatus.Success,
            ProcessedAt = DateTime.UtcNow,
        });
        await db.SaveChangesAsync(ct);
        return new MessageSendResultDto("WhatsApp", "Simulated", false, null, "Simulated: logged, not sent.");
    }
}
