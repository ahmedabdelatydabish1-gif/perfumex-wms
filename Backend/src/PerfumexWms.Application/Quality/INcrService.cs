namespace PerfumexWms.Application.Quality;

public interface INcrService
{
    Task<NonConformanceReportDto> CreateNcrAsync(CreateNcrRequest request, CancellationToken cancellationToken = default);
    Task<NonConformanceReportDto> AddActionAsync(AddNcrActionRequest request, CancellationToken cancellationToken = default);
    Task<NonConformanceReportDto> CloseNcrAsync(CloseNcrRequest request, CancellationToken cancellationToken = default);
    Task<NonConformanceReportDto> GetNcrByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<NonConformanceReportDto>> GetNcrsAsync(string? status = null, CancellationToken cancellationToken = default);
}
