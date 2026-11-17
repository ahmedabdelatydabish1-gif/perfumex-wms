using PerfumexWms.Domain.Outbound;

namespace PerfumexWms.Application.Outbound;

public interface IShipmentDispatchService
{
    Task<ShipmentDto> CreateShipmentAsync(CreateShipmentRequest request, CancellationToken ct = default);
    Task<ShipmentDto> GetShipmentByIdAsync(Guid shipmentId, CancellationToken ct = default);
    Task<IReadOnlyCollection<ShipmentDto>> GetShipmentsAsync(Guid warehouseId, ShipmentStatus? status = null, CancellationToken ct = default);
    Task<ShipmentConsolidationDto> ConsolidateShipmentsAsync(ConsolidateShipmentsRequest request, CancellationToken ct = default);

    Task<LoadingSessionDto> StartLoadingSessionAsync(CreateLoadingSessionRequest request, CancellationToken ct = default);
    Task<LoadingSessionDto> ScanLoadingPackageAsync(ScanLoadingPackageRequest request, CancellationToken ct = default);
    Task<LoadingSessionDto> CloseLoadingSessionAsync(Guid loadingSessionId, CancellationToken ct = default);

    Task<DispatchDto> DispatchShipmentAsync(CreateDispatchRequest request, CancellationToken ct = default);
    Task<DeliveryConfirmationDto> RecordDeliveryConfirmationAsync(RecordDeliveryConfirmationRequest request, CancellationToken ct = default);
}
