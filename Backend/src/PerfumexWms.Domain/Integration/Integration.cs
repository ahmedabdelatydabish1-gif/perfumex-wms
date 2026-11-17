using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Integration;

public enum MessageDirection { Inbound, Outbound }
public enum MessageStatus { Pending, Processing, Success, Failed, Retry, DeadLetter }

public class IntegrationMessage : BaseEntity
{
    public string MessageId { get; set; } = Guid.NewGuid().ToString();
    public MessageDirection Direction { get; set; }
    public string MessageType { get; set; } = string.Empty; // Item, Customer, PurchaseOrder, SalesOrder, ProductionNotice, GrnEvent, DispatchEvent, AdjustmentEvent, RecallNotice, SensorData
    public MessageStatus Status { get; set; } = MessageStatus.Pending;
    public string Payload { get; set; } = string.Empty;
    public string? ErrorMessage { get; set; }
    public int RetryCount { get; set; }
    public int MaxRetries { get; set; } = 3;
    public DateTime? ProcessedAt { get; set; }
}

public class IntegrationApiKey : BaseEntity
{
    public string ClientName { get; set; } = string.Empty;
    public string ApiKeyHash { get; set; } = string.Empty;
    public string Scopes { get; set; } = "read:all,write:inbound";
    public bool IsActive { get; set; } = true;
    public DateTime? ExpiresAt { get; set; }
}

public class SensorReading : BaseEntity
{
    public Guid WarehouseId { get; set; }
    public Guid? ZoneId { get; set; }
    public Guid? LocationId { get; set; }
    public string SensorType { get; set; } = "Temperature"; // Temperature, Humidity
    public decimal Value { get; set; }
    public string Unit { get; set; } = "C"; // C, %
    public DateTime RecordedAt { get; set; } = DateTime.UtcNow;
}

public class IntegrationWebhook : BaseEntity
{
    public string EventType { get; set; } = string.Empty; // grn.completed, dispatch.shipped, adjustment.posted
    public string TargetUrl { get; set; } = string.Empty;
    public string SecretToken { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}
