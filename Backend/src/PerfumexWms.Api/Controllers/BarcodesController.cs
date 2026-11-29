using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Asp.Versioning;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Application.Barcodes;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController, Route("api/v{version:apiVersion}/barcodes"), ApiVersion("1.0")]
public sealed class BarcodesController(AppDbContext db, IBarcodeService barcodeService) : ControllerBase
{
    [HttpGet, HasPermission("Item.View")]
    public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] string? type, [FromQuery] string? entityType, [FromQuery] Guid? entityId, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 50, CancellationToken ct = default)
    {
        var q = db.Barcodes.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search)) q = q.Where(b => b.Value.Contains(search.Trim()));
        if (!string.IsNullOrWhiteSpace(type)) q = q.Where(b => b.Type == type);
        if (!string.IsNullOrWhiteSpace(entityType)) q = q.Where(b => b.LinkedEntityType == entityType);
        if (entityId.HasValue) q = q.Where(b => b.LinkedEntityId == entityId.Value);
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(b => b.Status == status);

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(b => b.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(b => new BarcodeDto(b.Id, b.Value, b.Type, b.LinkedEntityType, b.LinkedEntityId, b.LinkedEntityType, b.Source, b.Status, b.Notes, b.CreatedAt))
            .ToListAsync(ct);

        return Ok(new { total, page, pageSize, items });
    }

    [HttpPost, HasPermission("Item.Edit")]
    public async Task<IActionResult> Register(RegisterBarcodeRequest r, CancellationToken ct)
    {
        try
        {
            var user = User.Identity?.Name ?? "system";
            var result = await barcodeService.RegisterAsync(r, user, ct);
            return Ok(result);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { error = ex.Message });
        }
    }

    [HttpPost("generate"), HasPermission("Item.Edit")]
    public async Task<IActionResult> Generate(GenerateBarcodeRequest r, CancellationToken ct)
    {
        var user = User.Identity?.Name ?? "system";
        var result = await barcodeService.GenerateAsync(r, user, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/status"), HasPermission("Item.Edit")]
    public async Task<IActionResult> ToggleStatus(Guid id, [FromBody] ItemStatusRequest r, CancellationToken ct)
    {
        var b = await db.Barcodes.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (b == null) return NotFound();

        if (string.Equals(r.Status, "Inactive", StringComparison.OrdinalIgnoreCase))
            b.Deactivate(r.Reason);
        else
            b.Activate();

        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpPost("resolve"), HasPermission("Item.View")]
    public async Task<IActionResult> Resolve([FromBody] BarcodeResolveRequest r, CancellationToken ct)
    {
        try
        {
            var resolved = await barcodeService.ResolveAsync(r.Value, ct);
            return Ok(resolved);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { error = ex.Message });
        }
    }

    /// <summary>Reads a GS1 DataMatrix, GS1-128, SSCC or EAN scan (F01) and finds the item; a malformed code comes back with its reasons.</summary>
    [HttpPost("parse"), HasPermission("Item.View")]
    public async Task<ActionResult<BarcodeParseDto>> Parse([FromBody] BarcodeParseRequest r, CancellationToken ct)
        => Ok(await barcodeService.ParseAsync(r.Value ?? string.Empty, ct));

    [HttpPost("validate-scan"), HasPermission("Item.View")]
    public async Task<IActionResult> ValidateScan([FromBody] ScanValidationRequest r, CancellationToken ct)
    {
        var user = User.Identity?.Name ?? "operator";
        var result = await barcodeService.ValidateScanAsync(r, user, ct);
        return Ok(result);
    }

    [HttpGet("templates"), HasPermission("Item.View")]
    public async Task<IActionResult> ListTemplates(CancellationToken ct)
    {
        var templates = await db.BarcodeTemplates.AsNoTracking().Where(t => t.IsActive).ToListAsync(ct);
        return Ok(templates);
    }

    [HttpPost("templates"), HasPermission("Item.Edit")]
    public async Task<IActionResult> CreateTemplate(BarcodeTemplateRequest r, CancellationToken ct)
    {
        var t = new BarcodeTemplate(r.Code, r.Name, r.EntityType, r.TemplateType, r.LayoutDefinition, r.SupportedFields, r.DefaultWidthMm, r.DefaultHeightMm, r.IsActive);
        db.BarcodeTemplates.Add(t);
        await db.SaveChangesAsync(ct);
        return Ok(t);
    }

    [HttpPost("render-label"), HasPermission("Item.View")]
    public async Task<IActionResult> RenderLabel([FromBody] RenderLabelRequest r, CancellationToken ct)
    {
        var result = await barcodeService.RenderLabelAsync(r, ct);
        return Ok(result);
    }

    [HttpPost("print"), HasPermission("Item.Edit")]
    public async Task<IActionResult> Print([FromBody] PrintBarcodeRequest r, CancellationToken ct)
    {
        var user = User.Identity?.Name ?? "operator";
        var result = await barcodeService.PrintAsync(r, user, ct);
        return Ok(result);
    }

    [HttpGet("print-history"), HasPermission("Item.View")]
    public async Task<IActionResult> PrintHistory([FromQuery] string? barcodeValue, [FromQuery] int limit = 50, CancellationToken ct = default)
    {
        var q = db.BarcodePrintHistories.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(barcodeValue)) q = q.Where(h => h.BarcodeValue == barcodeValue.Trim());
        var history = await q.OrderByDescending(h => h.PrintedAt).Take(limit).ToListAsync(ct);
        return Ok(history);
    }
}
