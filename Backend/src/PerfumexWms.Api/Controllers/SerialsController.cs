using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Paging;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/serials"), Authorize(Policy = "FullSession")]
public sealed class SerialsController(
    AppDbContext db,
    ISerialService serialService) : ControllerBase
{
    [HttpGet, HasPermission("Serial.View")]
    public async Task<ActionResult<PagedResult<SerialDto>>> List(
        [FromQuery] Guid? itemId,
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken ct)
    {
        var p = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 20, 1, 100);

        var q = db.Serials
            .AsNoTracking()
            .Include(s => s.Item)
            .Include(s => s.ProductVariant)
            .Include(s => s.Batch)
            .Include(s => s.Warehouse)
            .Include(s => s.Location)
            .AsQueryable();

        if (itemId.HasValue) q = q.Where(s => s.ItemId == itemId.Value);
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(s => s.Status == status.Trim());
        if (!string.IsNullOrWhiteSpace(search))
        {
            var str = search.Trim();
            q = q.Where(s => s.Number.Contains(str) || s.Item.Sku.Contains(str));
        }

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(s => s.CreatedAt).Skip((p - 1) * size).Take(size).ToListAsync(ct);

        var dtos = items.Select(s => new SerialDto(
            s.Id,
            s.Number,
            s.ItemId,
            s.Item?.Sku ?? string.Empty,
            s.Item?.NameEn ?? string.Empty,
            s.ProductVariantId,
            s.ProductVariant?.VariantSku,
            s.BatchId,
            s.Batch?.Number,
            s.ReceiptRef,
            s.WarehouseId,
            s.Warehouse?.Name,
            s.LocationId,
            s.Location?.Barcode,
            s.Status,
            s.Notes)).ToList();

        return Ok(new PagedResult<SerialDto>(dtos, total, p, size));
    }

    [HttpPost, HasPermission("Serial.Create")]
    public async Task<ActionResult<SerialDto>> Register([FromBody] CreateSerialRequest req, CancellationToken ct) =>
        Ok(await serialService.RegisterSerialAsync(req, ct));

    // P7-24 Serial Tracking timeline
    [HttpGet("{serialNumber}/tracking"), HasPermission("Serial.View")]
    public async Task<ActionResult<SerialTrackingTimelineDto>> GetTimeline(string serialNumber, CancellationToken ct) =>
        Ok(await serialService.GetSerialTimelineAsync(serialNumber, ct));
}
