using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Paging;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/replenishment"), Authorize(Policy = "FullSession")]
public sealed class ReplenishmentController(
    AppDbContext db,
    IReplenishmentEngine engine) : ControllerBase
{
    // P7-34 Replenishment Rules CRUD
    [HttpGet("rules"), HasPermission("Replenishment.View")]
    public async Task<ActionResult<PagedResult<ReplenishmentRuleDto>>> ListRules(
        [FromQuery] Guid? warehouseId,
        [FromQuery] string? strategy,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken ct)
    {
        var p = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 20, 1, 100);

        var q = db.ReplenishmentRules
            .AsNoTracking()
            .Include(r => r.Warehouse)
            .Include(r => r.DestinationLocation)
            .Include(r => r.Item)
            .Include(r => r.ProductVariant)
            .Include(r => r.SourceZone)
            .Include(r => r.SourceLocation)
            .AsQueryable();

        if (warehouseId.HasValue) q = q.Where(r => r.WarehouseId == warehouseId.Value);
        if (!string.IsNullOrWhiteSpace(strategy)) q = q.Where(r => r.Strategy == strategy.Trim());

        var total = await q.CountAsync(ct);
        var items = await q.OrderBy(r => r.Priority).Skip((p - 1) * size).Take(size).ToListAsync(ct);

        var dtos = items.Select(r => new ReplenishmentRuleDto(
            r.Id,
            r.WarehouseId,
            r.Warehouse?.Name ?? string.Empty,
            r.DestinationLocationId,
            r.DestinationLocation?.Barcode ?? string.Empty,
            r.ItemId,
            r.Item?.Sku ?? string.Empty,
            r.Item?.NameEn ?? string.Empty,
            r.ProductVariantId,
            r.ProductVariant?.VariantSku,
            r.Strategy,
            r.MinQuantity,
            r.MaxQuantity,
            r.ReplenishQuantity,
            r.SourceZoneId,
            r.SourceZone?.Name,
            r.SourceLocationId,
            r.SourceLocation?.Barcode,
            r.Priority,
            r.IsActive,
            r.Notes)).ToList();

        return Ok(new PagedResult<ReplenishmentRuleDto>(dtos, total, p, size));
    }

    [HttpPost("rules"), HasPermission("Replenishment.Edit")]
    public async Task<ActionResult<ReplenishmentRuleDto>> CreateRule([FromBody] CreateReplenishmentRuleRequest req, CancellationToken ct)
    {
        var rule = new ReplenishmentRule(
            req.WarehouseId,
            req.DestinationLocationId,
            req.ItemId,
            req.Strategy,
            req.MinQuantity,
            req.MaxQuantity,
            req.ReplenishQuantity,
            req.ProductVariantId,
            req.SourceZoneId,
            req.SourceLocationId,
            req.Priority,
            req.IsActive,
            req.Notes);

        db.ReplenishmentRules.Add(rule);
        await db.SaveChangesAsync(ct);

        var saved = await db.ReplenishmentRules
            .Include(r => r.Warehouse)
            .Include(r => r.DestinationLocation)
            .Include(r => r.Item)
            .Include(r => r.ProductVariant)
            .Include(r => r.SourceZone)
            .Include(r => r.SourceLocation)
            .SingleAsync(r => r.Id == rule.Id, ct);

        return Ok(new ReplenishmentRuleDto(
            saved.Id,
            saved.WarehouseId,
            saved.Warehouse?.Name ?? string.Empty,
            saved.DestinationLocationId,
            saved.DestinationLocation?.Barcode ?? string.Empty,
            saved.ItemId,
            saved.Item?.Sku ?? string.Empty,
            saved.Item?.NameEn ?? string.Empty,
            saved.ProductVariantId,
            saved.ProductVariant?.VariantSku,
            saved.Strategy,
            saved.MinQuantity,
            saved.MaxQuantity,
            saved.ReplenishQuantity,
            saved.SourceZoneId,
            saved.SourceZone?.Name,
            saved.SourceLocationId,
            saved.SourceLocation?.Barcode,
            saved.Priority,
            saved.IsActive,
            saved.Notes));
    }

    // P7-35 Replenishment Engine Run
    [HttpPost("evaluate"), HasPermission("Replenishment.Execute")]
    public async Task<ActionResult<IReadOnlyList<ReplenishmentTaskDto>>> Evaluate([FromQuery] Guid warehouseId, [FromQuery] string? strategy, CancellationToken ct) =>
        Ok(await engine.EvaluateAndGenerateTasksAsync(warehouseId, strategy, ct));

    [HttpGet("tasks"), HasPermission("Replenishment.View")]
    public async Task<ActionResult<PagedResult<ReplenishmentTaskDto>>> ListTasks(
        [FromQuery] Guid? warehouseId,
        [FromQuery] string? status,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken ct)
    {
        var p = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 20, 1, 100);

        var q = db.ReplenishmentTasks
            .AsNoTracking()
            .Include(t => t.Warehouse)
            .Include(t => t.SourceLocation)
            .Include(t => t.DestinationLocation)
            .Include(t => t.Item)
            .Include(t => t.ProductVariant)
            .Include(t => t.Batch)
            .Include(t => t.PackagingUnit)
            .Include(t => t.Uom)
            .AsQueryable();

        if (warehouseId.HasValue) q = q.Where(t => t.WarehouseId == warehouseId.Value);
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(t => t.Status == status.Trim());

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(t => t.CreatedAt).Skip((p - 1) * size).Take(size).ToListAsync(ct);

        var dtos = items.Select(t => new ReplenishmentTaskDto(
            t.Id,
            t.TaskNumber,
            t.RuleId,
            t.Strategy,
            t.WarehouseId,
            t.Warehouse?.Name ?? string.Empty,
            t.SourceLocationId,
            t.SourceLocation?.Barcode ?? string.Empty,
            t.DestinationLocationId,
            t.DestinationLocation?.Barcode ?? string.Empty,
            t.ItemId,
            t.Item?.Sku ?? string.Empty,
            t.Item?.NameEn ?? string.Empty,
            t.ProductVariantId,
            t.ProductVariant?.VariantSku,
            t.BatchId,
            t.Batch?.Number,
            t.PackagingUnitId,
            t.PackagingUnit?.Barcode,
            t.RequestedQuantity,
            t.CompletedQuantity,
            t.UomId,
            t.Uom?.Code ?? string.Empty,
            t.Status,
            t.Priority,
            t.AssignedToUserId,
            t.CreatedAt,
            t.CompletedAt,
            t.Notes)).ToList();

        return Ok(new PagedResult<ReplenishmentTaskDto>(dtos, total, p, size));
    }

    // P7-36 Task Execution via scan
    [HttpPost("tasks/execute"), HasPermission("Replenishment.Execute")]
    public async Task<ActionResult<ReplenishmentTaskDto>> ExecuteTask([FromBody] ExecuteReplenishmentTaskRequest req, CancellationToken ct) =>
        Ok(await engine.ExecuteTaskAsync(req, ct));
}
