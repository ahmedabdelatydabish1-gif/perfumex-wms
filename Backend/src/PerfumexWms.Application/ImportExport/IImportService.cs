namespace PerfumexWms.Application.ImportExport;

public interface IImportService
{
    Task<ImportPreviewResponse> PreviewImportAsync(ImportPreviewRequest request, CancellationToken ct = default);
    Task<CommitImportResponse> CommitImportAsync(CommitImportRequest request, CancellationToken ct = default);
}
