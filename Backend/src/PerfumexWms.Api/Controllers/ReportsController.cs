using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Reports;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/reports")]
public class ReportsController : ControllerBase
{
    private readonly IReportingService _reporting;
    private readonly IReportExportService _export;

    public ReportsController(IReportingService reporting, IReportExportService export)
    {
        _reporting = reporting;
        _export = export;
    }

    [HttpGet("inventory")]
    public async Task<IActionResult> GetInventoryReport([FromQuery] ReportFilterDto filter, CancellationToken ct) =>
        Ok(await _reporting.GetInventoryReportAsync(filter, ct));

    [HttpGet("inventory-aging")]
    public async Task<IActionResult> GetInventoryAgingReport([FromQuery] ReportFilterDto filter, CancellationToken ct) =>
        Ok(await _reporting.GetInventoryAgingReportAsync(filter, ct));

    [HttpGet("brand-authenticity")]
    public async Task<IActionResult> GetBrandAuthenticityReport([FromQuery] ReportFilterDto filter, CancellationToken ct) =>
        Ok(await _reporting.GetBrandAuthenticityReportAsync(filter, ct));

    [HttpGet("inbound")]
    public async Task<IActionResult> GetInboundReport([FromQuery] ReportFilterDto filter, CancellationToken ct) =>
        Ok(await _reporting.GetInboundReportAsync(filter, ct));

    [HttpGet("outbound")]
    public async Task<IActionResult> GetOutboundReport([FromQuery] ReportFilterDto filter, CancellationToken ct) =>
        Ok(await _reporting.GetOutboundReportAsync(filter, ct));

    [HttpGet("transfers")]
    public async Task<IActionResult> GetTransferReport([FromQuery] ReportFilterDto filter, CancellationToken ct) =>
        Ok(await _reporting.GetTransferReportAsync(filter, ct));

    [HttpGet("perfume-ops")]
    public async Task<IActionResult> GetPerfumeOpsReport([FromQuery] ReportFilterDto filter, CancellationToken ct) =>
        Ok(await _reporting.GetPerfumeOpsReportAsync(filter, ct));

    [HttpGet("warehouse")]
    public async Task<IActionResult> GetWarehouseReport([FromQuery] ReportFilterDto filter, CancellationToken ct) =>
        Ok(await _reporting.GetWarehouseReportAsync(filter, ct));

    [HttpGet("counting")]
    public async Task<IActionResult> GetCountingReport([FromQuery] ReportFilterDto filter, CancellationToken ct) =>
        Ok(await _reporting.GetCountingReportAsync(filter, ct));

    [HttpGet("labor")]
    public async Task<IActionResult> GetLaborReport([FromQuery] ReportFilterDto filter, CancellationToken ct) =>
        Ok(await _reporting.GetLaborReportAsync(filter, ct));

    [HttpPost("export")]
    public async Task<IActionResult> ExportReport([FromBody] ReportExportRequest request, CancellationToken ct)
    {
        var bytes = await _export.ExportReportAsync(request, ct);
        var mime = request.Format.Equals("PDF", StringComparison.OrdinalIgnoreCase) ? "application/pdf" : "text/csv";
        var ext = request.Format.Equals("PDF", StringComparison.OrdinalIgnoreCase) ? "pdf" : "csv";
        return File(bytes, mime, $"{request.ReportType}_{DateTime.UtcNow:yyyyMMdd_HHmmss}.{ext}");
    }
}
