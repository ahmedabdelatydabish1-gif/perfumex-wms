namespace PerfumexWms.Application.Reports;

public interface IReportExportService
{
    Task<byte[]> ExportReportAsync(ReportExportRequest request, CancellationToken ct = default);
}
