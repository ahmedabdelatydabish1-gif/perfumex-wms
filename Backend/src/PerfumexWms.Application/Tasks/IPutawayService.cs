namespace PerfumexWms.Application.Tasks;

public interface IPutawayService
{
    Task<PutawayTaskDto> GeneratePutawayTaskFromQcAsync(Guid qcInspectionId, CancellationToken ct = default);
    Task<PutawayTaskDto> GeneratePutawayTaskFromGrnAsync(Guid grnId, Guid grnLineId, CancellationToken ct = default);
    Task<Guid> SuggestOptimalDestinationLocationAsync(Guid warehouseId, Guid itemId, decimal quantity, CancellationToken ct = default);
    Task<PutawayTaskDto> ExecutePutawayScanAsync(ExecutePutawayScanRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<PutawayTaskDto>> GetPutawayTasksAsync(Guid warehouseId, string? status, CancellationToken ct = default);
}
