namespace PerfumexWms.Application.Inbound;

public interface IReceivingService
{
    Task<ReceivingSessionDto> StartSessionAsync(StartReceivingSessionRequest request, CancellationToken cancellationToken = default);
    Task<GrnLineDto> ReceiveLineByScanAsync(ReceiveLineScanRequest request, CancellationToken cancellationToken = default);
    Task<GrnDto> PostGrnAsync(PostGrnRequest request, CancellationToken cancellationToken = default);
    Task<GrnDto> GetGrnByIdAsync(Guid grnId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<GrnDto>> GetGrnsAsync(Guid? warehouseId = null, CancellationToken cancellationToken = default);
    Task ReviewVarianceAsync(Guid varianceId, bool approve, string? rejectionReason = null, CancellationToken cancellationToken = default);
}
