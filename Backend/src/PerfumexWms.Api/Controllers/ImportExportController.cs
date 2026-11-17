using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.ImportExport;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/import-export")]
public class ImportExportController : ControllerBase
{
    private readonly IImportService _import;
    private readonly IExportService _export;
    private readonly ITemplateGeneratorService _templates;

    public ImportExportController(IImportService import, IExportService export, ITemplateGeneratorService templates)
    {
        _import = import;
        _export = export;
        _templates = templates;
    }

    [HttpGet("template/{entityType}")]
    public IActionResult DownloadTemplate(string entityType)
    {
        var bytes = _templates.GenerateCsvTemplate(entityType);
        return File(bytes, "text/csv", $"{entityType}_Template.csv");
    }

    [HttpPost("preview")]
    public async Task<IActionResult> Preview([FromBody] ImportPreviewRequest request, CancellationToken ct) =>
        Ok(await _import.PreviewImportAsync(request, ct));

    [HttpPost("commit")]
    public async Task<IActionResult> Commit([FromBody] CommitImportRequest request, CancellationToken ct) =>
        Ok(await _import.CommitImportAsync(request, ct));

    [HttpGet("export/{entityType}")]
    public async Task<IActionResult> Export(string entityType, CancellationToken ct)
    {
        var bytes = await _export.ExportEntityListAsync(entityType, ct);
        return File(bytes, "text/csv", $"{entityType}_Export_{DateTime.UtcNow:yyyyMMdd}.csv");
    }
}
