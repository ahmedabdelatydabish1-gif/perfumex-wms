namespace PerfumexWms.Application.Inventory;

public interface IBatchService
{
    Task<BatchDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<BatchDto> CreateAsync(CreateBatchRequest request, CancellationToken cancellationToken = default);
    Task<BatchDto> UpdateAsync(Guid id, UpdateBatchRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<BatchDto>> GetBatchesForItemAsync(Guid itemId, CancellationToken cancellationToken = default);
    Task<BatchTraceabilityDto> GetTraceabilityAsync(Guid batchId, CancellationToken cancellationToken = default);
}
