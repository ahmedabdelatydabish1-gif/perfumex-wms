using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.ImportExport;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Authorize(Policy = "FullSession")]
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

    private const int MaxImportRows = 5000;
    private static readonly HashSet<string> SupportedColumns = new(StringComparer.OrdinalIgnoreCase)
    {
        "SKU", "NameEn", "NameAr", "CategoryCode", "BrandCode", "BaseUom", "Barcode", "TrackingMethod", "MinStock", "MaxStock"
    };

    private static string? FindUnsupportedColumn(IReadOnlyList<IReadOnlyDictionary<string, string>> rows) =>
        rows.SelectMany(row => row.Keys).FirstOrDefault(column =>
            string.IsNullOrWhiteSpace(column) || column.Length > 64 || !SupportedColumns.Contains(column));

    private static bool IsSupportedEntity(string entityType) =>
        string.Equals(entityType, "Items", StringComparison.OrdinalIgnoreCase);

    [HttpGet("template/{entityType}"), HasPermission("Item.View")]
    public IActionResult DownloadTemplate(string entityType)
    {
        if (!IsSupportedEntity(entityType))
            return BadRequest(new { message = "Import/export is currently supported for Items only." });

        var bytes = _templates.GenerateCsvTemplate(entityType);
        return File(bytes, "text/csv; charset=utf-8", $"{entityType}_Template.csv");
    }

    [HttpPost("preview"), HasPermission("Item.Create")]
    public async Task<IActionResult> Preview([FromBody] ImportPreviewRequest request, CancellationToken ct)
    {
        if (!IsSupportedEntity(request.EntityType))
            return BadRequest(new { message = "Import is currently supported for Items only." });
        if (request.Rows is null || request.Rows.Count is 0 or > MaxImportRows)
            return BadRequest(new { message = $"The import must contain between 1 and {MaxImportRows} data rows." });
        var unsupportedColumn = FindUnsupportedColumn(request.Rows);
        if (unsupportedColumn is not null)
            return BadRequest(new { message = $"Unsupported or invalid CSV column: {unsupportedColumn}" });
        if (string.IsNullOrWhiteSpace(request.FileName) || request.FileName.Length > 255)
            return BadRequest(new { message = "A file name of 255 characters or fewer is required." });

        return Ok(await _import.PreviewImportAsync(request, ct));
    }

    [HttpPost("commit"), HasPermission("Item.Create")]
    public async Task<IActionResult> Commit([FromBody] CommitImportRequest request, CancellationToken ct)
    {
        if (!IsSupportedEntity(request.EntityType))
            return BadRequest(new { message = "Import is currently supported for Items only." });
        if (request.Rows is null || request.Rows.Count is 0 or > MaxImportRows)
            return BadRequest(new { message = $"The import must contain between 1 and {MaxImportRows} data rows." });
        var unsupportedColumn = FindUnsupportedColumn(request.Rows);
        if (unsupportedColumn is not null)
            return BadRequest(new { message = $"Unsupported or invalid CSV column: {unsupportedColumn}" });
        if (request.Policy is not ("SkipFailed" or "AbortAll"))
            return BadRequest(new { message = "Import policy must be SkipFailed or AbortAll." });
        if (string.IsNullOrWhiteSpace(request.FileName) || request.FileName.Length > 255)
            return BadRequest(new { message = "A file name of 255 characters or fewer is required." });

        return Ok(await _import.CommitImportAsync(request, ct));
    }

    [HttpGet("export/{entityType}"), HasPermission("Item.Export")]
    public async Task<IActionResult> Export(string entityType, CancellationToken ct)
    {
        if (!IsSupportedEntity(entityType))
            return BadRequest(new { message = "Export is currently supported for Items only." });
        var bytes = await _export.ExportEntityListAsync(entityType, ct);
        return File(bytes, "text/csv; charset=utf-8", $"{entityType}_Export_{DateTime.UtcNow:yyyyMMdd}.csv");
    }
}
