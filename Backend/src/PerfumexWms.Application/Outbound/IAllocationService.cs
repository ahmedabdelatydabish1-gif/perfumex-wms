using PerfumexWms.Domain.Outbound;

namespace PerfumexWms.Application.Outbound;

public interface IAllocationService
{
    Task<IReadOnlyCollection<AllocationPreviewItemDto>> PreviewAllocationAsync(Guid salesOrderId, AllocationStrategy? strategy = null, CancellationToken ct = default);
    Task<IReadOnlyCollection<AllocationDto>> AllocateOrderAsync(AllocateSalesOrderRequest request, CancellationToken ct = default);
    Task<AllocationDto> OverrideBatchAsync(ManualBatchOverrideRequest request, CancellationToken ct = default);
    Task<IReadOnlyCollection<AllocationDto>> GetAllocationsByOrderAsync(Guid salesOrderId, CancellationToken ct = default);
    Task DeallocateOrderAsync(Guid salesOrderId, string reason, CancellationToken ct = default);

    Task<ReservationDto> ReserveStockAsync(CreateReservationRequest request, CancellationToken ct = default);
    Task<ReservationDto> CancelReservationAsync(Guid reservationId, CancelReservationRequest request, CancellationToken ct = default);
    Task<int> ExpireReservationsJobAsync(CancellationToken ct = default);
}
