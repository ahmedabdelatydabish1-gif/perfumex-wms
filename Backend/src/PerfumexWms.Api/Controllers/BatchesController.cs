using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Paging;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/batches"), Authorize(Policy = "FullSession")]
public sealed class BatchesController(
    AppDbContext db,
    IBatchService batchService,
    IBatchCodeParser batchCodeParser,
    ICurrentUser currentUser) : ControllerBase
{
    [HttpGet, HasPermission("Batch.View")]
    public async Task<ActionResult<PagedResult<BatchDto>>> List(
        [FromQuery] Guid? itemId,
        [FromQuery] Guid? brandId,
        [FromQuery] string? status,
        [FromQuery] string? search,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken ct)
    {
        var p = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 20, 1, 100);

        var q = db.Batches
            .AsNoTracking()
            .Include(b => b.Item)
            .Include(b => b.Brand)
            .Include(b => b.Supplier)
            .Include(b => b.Manufacturer)
            .AsQueryable();

        if (itemId.HasValue) q = q.Where(b => b.ItemId == itemId.Value);
        if (brandId.HasValue) q = q.Where(b => b.BrandId == brandId.Value);
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(b => b.Status == status.Trim());
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            q = q.Where(b => b.Number.Contains(s) || (b.SupplierBatchCode != null && b.SupplierBatchCode.Contains(s)) ||
                             (b.InternalBatchCode != null && b.InternalBatchCode.Contains(s)) ||
                             b.Item.Sku.Contains(s));
        }

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(b => b.CreatedAt).Skip((p - 1) * size).Take(size).ToListAsync(ct);

        var dtos = items.Select(b => new BatchDto(
            b.Id,
            b.Number,
            b.ItemId,
            b.Item?.Sku ?? string.Empty,
            b.Item?.NameEn ?? string.Empty,
            b.BrandId,
            b.Brand?.Name,
            b.SupplierId,
            b.Supplier?.Name,
            b.ManufacturerId,
            b.Manufacturer?.Name,
            b.SupplierBatchCode,
            b.InternalBatchCode,
            b.ManufacturingDate,
            b.ExpiryDate,
            b.ReceivingDate,
            b.QcStatus,
            b.Status,
            b.IsExpired,
            b.Notes)).ToList();

        return Ok(new PagedResult<BatchDto>(dtos, total, p, size));
    }

    [HttpGet("{id:guid}"), HasPermission("Batch.View")]
    public async Task<ActionResult<BatchDto>> Get(Guid id, CancellationToken ct) =>
        Ok(await batchService.GetByIdAsync(id, ct));

    /// <summary>A person releases or rejects a received batch, with a reason (tasks20 T133). Never automatic.</summary>
    [HttpPost("{id:guid}/quality-decision"), HasPermission("Quality.Inspections.Approve")]
    public async Task<ActionResult<BatchQualityDecisionDto>> QualityDecision(Guid id, [FromBody] BatchQualityDecisionRequest request,
        [FromServices] IBatchQualityService quality, CancellationToken ct) =>
        Ok(await quality.DecideAsync(id, request, ct));

    /// <summary>Raw lots, finished batches and customers of a batch on one page (tasks20 T129, F28).</summary>
    [HttpGet("{id:guid}/genealogy"), HasPermission("Batch.View")]
    public async Task<ActionResult<BatchGenealogyDto>> Genealogy(Guid id, [FromServices] IBatchGenealogyService genealogy, CancellationToken ct) =>
        Ok(await genealogy.GetAsync(id, ct));

    [HttpPost, HasPermission("Batch.Create")]
    public async Task<ActionResult<BatchDto>> Create([FromBody] CreateBatchRequest request, CancellationToken ct) =>
        Ok(await batchService.CreateAsync(request, ct));

    [HttpPut("{id:guid}"), HasPermission("Batch.Edit")]
    public async Task<ActionResult<BatchDto>> Update(Guid id, [FromBody] UpdateBatchRequest request, CancellationToken ct) =>
        Ok(await batchService.UpdateAsync(id, request, ct));

    [HttpGet("by-item/{itemId:guid}"), HasPermission("Batch.View")]
    public async Task<ActionResult<IReadOnlyList<BatchDto>>> GetByItem(Guid itemId, CancellationToken ct) =>
        Ok(await batchService.GetBatchesForItemAsync(itemId, ct));

    // P7-25 Traceability Query
    [HttpGet("{id:guid}/traceability"), HasPermission("Batch.View")]
    public async Task<ActionResult<BatchTraceabilityDto>> GetTraceability(Guid id, CancellationToken ct) =>
        Ok(await batchService.GetTraceabilityAsync(id, ct));

    // P7-20 & P7-22 Brand Batch Code Rules
    [HttpGet("rules"), HasPermission("Batch.View")]
    public async Task<ActionResult<IReadOnlyList<BrandBatchCodeRuleDto>>> ListRules([FromQuery] Guid? brandId, CancellationToken ct)
    {
        var q = db.BrandBatchCodeRules.AsNoTracking().Include(r => r.Brand).AsQueryable();
        if (brandId.HasValue) q = q.Where(r => r.BrandId == brandId.Value);

        var rules = await q.OrderByDescending(r => r.EffectiveDate).ToListAsync(ct);
        return Ok(rules.Select(r => new BrandBatchCodeRuleDto(
            r.Id,
            r.BrandId,
            r.Brand?.Name ?? string.Empty,
            r.Pattern,
            r.Format,
            r.Description,
            r.MfgExtractionRule,
            r.ExpiryExtractionRule,
            r.Version,
            r.EffectiveDate,
            r.ReviewStatus,
            r.ReviewedBy,
            r.ReviewedAt,
            r.Notes)).ToList());
    }

    [HttpPost("rules"), HasPermission("Batch.Edit")]
    public async Task<ActionResult<BrandBatchCodeRuleDto>> CreateRule([FromBody] CreateBrandBatchCodeRuleRequest req, CancellationToken ct)
    {
        var brand = await db.Brands.FirstOrDefaultAsync(b => b.Id == req.BrandId, ct)
            ?? throw new Application.Exceptions.AppException("brand_not_found", "Brand not found.", 404);

        var rule = new BrandBatchCodeRule(
            req.BrandId,
            req.Pattern,
            req.Format,
            req.Description,
            req.MfgExtractionRule,
            req.ExpiryExtractionRule,
            req.Version,
            req.EffectiveDate,
            reviewStatus: "Draft",
            notes: req.Notes);

        db.BrandBatchCodeRules.Add(rule);
        await db.SaveChangesAsync(ct);

        return Ok(new BrandBatchCodeRuleDto(
            rule.Id,
            rule.BrandId,
            brand.Name,
            rule.Pattern,
            rule.Format,
            rule.Description,
            rule.MfgExtractionRule,
            rule.ExpiryExtractionRule,
            rule.Version,
            rule.EffectiveDate,
            rule.ReviewStatus,
            rule.ReviewedBy,
            rule.ReviewedAt,
            rule.Notes));
    }

    [HttpPost("rules/{id:guid}/review"), HasPermission("Batch.Edit")]
    public async Task<IActionResult> ReviewRule(Guid id, [FromQuery] bool approve = true, [FromQuery] string? notes = null, CancellationToken ct = default)
    {
        var rule = await db.BrandBatchCodeRules.FirstOrDefaultAsync(r => r.Id == id, ct)
            ?? throw new Application.Exceptions.AppException("rule_not_found", "Rule not found.", 404);

        rule.Review(currentUser.UserId ?? "REVIEWER", approve, notes);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // P7-21 Batch Code Parser
    [HttpPost("parse-code"), HasPermission("Batch.View")]
    public async Task<ActionResult<BatchParseResultDto>> ParseBatchCode([FromBody] ParseBatchCodeRequest req, CancellationToken ct) =>
        Ok(await batchCodeParser.ParseBatchCodeAsync(req.BrandId, req.BatchCode, ct));
}
