using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Integration;
using PerfumexWms.Domain.Integration;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class IntegrationService : IIntegrationService
{
    private readonly AppDbContext _db;

    public IntegrationService(AppDbContext db) => _db = db;

    public async Task<IntegrationMessage> ReceiveInboundMessageAsync(InboundIntegrationMessageDto dto, CancellationToken ct = default)
    {
        var msg = new IntegrationMessage
        {
            Direction = MessageDirection.Inbound,
            MessageType = dto.MessageType,
            Payload = dto.Payload,
            Status = MessageStatus.Success,
            ProcessedAt = DateTime.UtcNow
        };
        _db.Set<IntegrationMessage>().Add(msg);
        await _db.SaveChangesAsync(ct);
        return msg;
    }

    public async Task<SensorReading> IngestSensorReadingAsync(IngestSensorDataDto dto, CancellationToken ct = default)
    {
        var reading = new SensorReading
        {
            WarehouseId = dto.WarehouseId,
            ZoneId = dto.ZoneId,
            LocationId = dto.LocationId,
            SensorType = dto.SensorType,
            Value = dto.Value,
            Unit = dto.Unit,
            RecordedAt = DateTime.UtcNow
        };
        _db.Set<SensorReading>().Add(reading);
        await _db.SaveChangesAsync(ct);
        return reading;
    }

    public async Task<IntegrationMessage> PublishOutboundEventAsync(DispatchWebhookDto dto, CancellationToken ct = default)
    {
        var msg = new IntegrationMessage
        {
            Direction = MessageDirection.Outbound,
            MessageType = dto.EventType,
            Payload = dto.Payload,
            Status = MessageStatus.Success,
            ProcessedAt = DateTime.UtcNow
        };
        _db.Set<IntegrationMessage>().Add(msg);
        await _db.SaveChangesAsync(ct);
        return msg;
    }

    public async Task<IntegrationMessage> ReplayMessageAsync(Guid messageId, CancellationToken ct = default)
    {
        var msg = await _db.Set<IntegrationMessage>().FirstOrDefaultAsync(m => m.Id == messageId, ct)
            ?? throw new InvalidOperationException("Integration message not found.");

        msg.RetryCount++;
        msg.Status = MessageStatus.Processing;
        msg.ProcessedAt = DateTime.UtcNow;
        msg.Status = MessageStatus.Success;

        await _db.SaveChangesAsync(ct);
        return msg;
    }

    public async Task<List<IntegrationMessage>> GetMessagesAsync(MessageStatus? status = null, CancellationToken ct = default)
    {
        var q = _db.Set<IntegrationMessage>().AsQueryable();
        if (status.HasValue) q = q.Where(m => m.Status == status.Value);
        return await q.OrderByDescending(m => m.CreatedAt).Take(100).ToListAsync(ct);
    }
}
