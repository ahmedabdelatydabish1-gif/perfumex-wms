using PerfumexWms.Domain.Tasks;

namespace PerfumexWms.Application.Tasks;

public interface ITaskEngine
{
    Task<WarehouseTaskDto> CreateTaskAsync(CreateWarehouseTaskRequest request, CancellationToken ct = default);
    Task AddDependencyAsync(Guid dependentTaskId, Guid prerequisiteTaskId, string type = "MustCompleteBefore", CancellationToken ct = default);
    Task<bool> CanTaskStartAsync(Guid taskId, CancellationToken ct = default);

    Task<WarehouseTaskDto> AssignTaskAsync(AssignTaskRequest request, CancellationToken ct = default);
    Task<WarehouseTaskDto> AcceptTaskAsync(Guid taskId, CancellationToken ct = default);
    Task<WarehouseTaskDto> StartTaskAsync(Guid taskId, CancellationToken ct = default);
    Task<WarehouseTaskDto> PauseTaskAsync(Guid taskId, string? reason, CancellationToken ct = default);
    Task<WarehouseTaskDto> CompleteTaskAsync(Guid taskId, CancellationToken ct = default);
    Task<WarehouseTaskDto> FailTaskAsync(FailTaskRequest request, CancellationToken ct = default);

    Task<IReadOnlyList<WarehouseTaskDto>> GetMyTasksAsync(Guid userId, CancellationToken ct = default);
    Task<IReadOnlyList<WarehouseTaskDto>> GetSupervisorQueueAsync(Guid warehouseId, TaskType? type, TaskPriority? priority, string? status, CancellationToken ct = default);
}
