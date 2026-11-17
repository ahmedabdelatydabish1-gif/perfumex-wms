namespace PerfumexWms.Application.ImportExport;

public interface IExportService
{
    Task<byte[]> ExportEntityListAsync(string entityType, CancellationToken ct = default);
}
