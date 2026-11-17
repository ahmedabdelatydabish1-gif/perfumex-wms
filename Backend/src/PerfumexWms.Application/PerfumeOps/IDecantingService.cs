namespace PerfumexWms.Application.PerfumeOps;

public interface IDecantingService
{
    Task<DecantingDto> CreateOrderAsync(CreateDecantingOrderRequest request, CancellationToken ct = default);
    Task<DecantingDto> ReserveMaterialsAsync(Guid orderId, CancellationToken ct = default);
    Task<DecantingDto> RecordExecutionAsync(Guid orderId, RecordActualDecantingRequest request, CancellationToken ct = default);
    Task<DecantingDto> CompleteQcAndApproveAsync(Guid orderId, DecantingQcRequest qc, bool isSupervisorApproval = false, CancellationToken ct = default);
    Task<DecantingDto> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<List<DecantingDto>> ListAsync(Guid warehouseId, CancellationToken ct = default);
}
