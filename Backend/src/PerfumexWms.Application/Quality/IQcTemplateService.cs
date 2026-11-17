namespace PerfumexWms.Application.Quality;

public interface IQcTemplateService
{
    Task<QcInspectionTemplateDto> CreateTemplateAsync(CreateTemplateRequest request, CancellationToken cancellationToken = default);
    Task<QcInspectionTemplateDto> GetTemplateByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<QcInspectionTemplateDto>> GetTemplatesAsync(string? targetType = null, CancellationToken cancellationToken = default);
    Task SeedDefaultChecklistsAsync(CancellationToken cancellationToken = default);
}
