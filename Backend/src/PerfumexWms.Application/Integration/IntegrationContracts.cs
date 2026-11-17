using PerfumexWms.Domain.Integration;

namespace PerfumexWms.Application.Integration;

public record InboundIntegrationMessageDto(
    string MessageType,
    string Payload
);

public record IngestSensorDataDto(
    Guid WarehouseId,
    Guid? ZoneId,
    Guid? LocationId,
    string SensorType,
    decimal Value,
    string Unit
);

public record DispatchWebhookDto(
    string EventType,
    string Payload
);
