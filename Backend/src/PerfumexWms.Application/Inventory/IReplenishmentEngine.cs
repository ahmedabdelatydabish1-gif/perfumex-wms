namespace PerfumexWms.Application.Inventory;

public interface IReplenishmentEngine
{
    Task<IReadOnlyList<ReplenishmentTaskDto>> EvaluateAndGenerateTasksAsync(Guid warehouseId, string? strategy = null, CancellationToken cancellationToken = default);
    Task<ReplenishmentTaskDto> ExecuteTaskAsync(ExecuteReplenishmentTaskRequest request, CancellationToken cancellationToken = default);
}
