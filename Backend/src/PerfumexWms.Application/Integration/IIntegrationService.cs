using PerfumexWms.Domain.Integration;

namespace PerfumexWms.Application.Integration;

public interface IIntegrationService
{
    Task<IntegrationMessage> ReceiveInboundMessageAsync(InboundIntegrationMessageDto dto, CancellationToken ct = default);
    Task<SensorReading> IngestSensorReadingAsync(IngestSensorDataDto dto, CancellationToken ct = default);
    Task<IntegrationMessage> PublishOutboundEventAsync(DispatchWebhookDto dto, CancellationToken ct = default);
    Task<IntegrationMessage> ReplayMessageAsync(Guid messageId, CancellationToken ct = default);
    Task<List<IntegrationMessage>> GetMessagesAsync(MessageStatus? status = null, CancellationToken ct = default);
}
