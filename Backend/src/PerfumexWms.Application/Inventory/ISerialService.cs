namespace PerfumexWms.Application.Inventory;

public interface ISerialService
{
    Task<SerialDto> GetByNumberAsync(Guid itemId, string number, CancellationToken cancellationToken = default);
    Task<SerialDto> RegisterSerialAsync(CreateSerialRequest request, CancellationToken cancellationToken = default);
    Task<SerialTrackingTimelineDto> GetSerialTimelineAsync(string serialNumber, CancellationToken cancellationToken = default);
}
