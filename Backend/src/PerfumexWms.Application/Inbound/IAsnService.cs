namespace PerfumexWms.Application.Inbound;

public interface IAsnService
{
    Task<AsnDto> CreateAsnAsync(CreateAsnRequest request, CancellationToken cancellationToken = default);
    Task<AsnDto> GetAsnByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AsnDto>> GetAsnsAsync(Guid? warehouseId = null, string? status = null, CancellationToken cancellationToken = default);
    Task<AsnDto> TransitionStatusAsync(Guid id, string newStatus, CancellationToken cancellationToken = default);
}
