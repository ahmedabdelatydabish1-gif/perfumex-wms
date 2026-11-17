namespace PerfumexWms.Application.Quality;

public interface IQcInspectionService
{
    Task<QcInspectionDto> CreateInspectionFromGrnAsync(CreateInspectionFromGrnRequest request, CancellationToken cancellationToken = default);
    Task<QcInspectionDto> RecordResultsAsync(RecordInspectionResultsRequest request, CancellationToken cancellationToken = default);
    Task<QcInspectionDto> ApproveConditionalReleaseAsync(Guid inspectionId, CancellationToken cancellationToken = default);
    Task<QcInspectionDto> GetInspectionByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<QcInspectionDto>> GetInspectionsAsync(Guid? grnId = null, string? outcome = null, CancellationToken cancellationToken = default);
}
