using PerfumexWms.Domain.Outbound;

namespace PerfumexWms.Application.Outbound;

public interface IWavePickingService
{
    Task<WaveDto> CreateWaveAsync(CreateWaveRequest request, CancellationToken ct = default);
    Task<WaveDto> ReleaseWaveAsync(Guid waveId, CancellationToken ct = default);
    Task<WaveDto> GetWaveByIdAsync(Guid waveId, CancellationToken ct = default);
    Task<IReadOnlyCollection<WaveDto>> GetWavesAsync(Guid warehouseId, WaveStatus? status = null, CancellationToken ct = default);

    Task<IReadOnlyCollection<PickingTaskDto>> GeneratePickingTasksForWaveAsync(Guid waveId, CancellationToken ct = default);
    Task<PickingTaskDto> GetPickingTaskByIdAsync(Guid taskId, CancellationToken ct = default);
    Task<IReadOnlyCollection<PickingTaskDto>> GetPickingTasksAsync(Guid warehouseId, Guid? assignedUserId = null, PickingTaskStatus? status = null, CancellationToken ct = default);

    Task<PickingLineDto> RecordScanPickAsync(ScanPickRequest request, CancellationToken ct = default);
    Task<ShortPickResultDto> RecordShortPickAsync(ShortPickRequest request, CancellationToken ct = default);
    Task<PickingTaskDto> CompletePickingTaskAsync(Guid taskId, CancellationToken ct = default);
}
