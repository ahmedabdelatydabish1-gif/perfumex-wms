using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Paging;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/packaging-units"), Authorize(Policy = "FullSession")]
public sealed class PackagingUnitsController(
    AppDbContext db,
    IPackagingUnitService packagingService) : ControllerBase
{
    [HttpGet, HasPermission("Packaging.View")]
    public async Task<ActionResult<PagedResult<PackagingUnitDto>>> List(
        [FromQuery] Guid? warehouseId,
        [FromQuery] string? type,
        [FromQuery] string? status,
        [FromQuery] string? barcode,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken ct)
    {
        var p = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 20, 1, 100);

        var q = db.PackagingUnits
            .AsNoTracking()
            .Include(u => u.Item)
            .Include(u => u.ProductVariant)
            .Include(u => u.Batch)
            .Include(u => u.Uom)
            .Include(u => u.Warehouse)
            .Include(u => u.Location)
            .Include(u => u.ChildUnits)
            .Include(u => u.Parent)
            .AsQueryable();

        if (warehouseId.HasValue) q = q.Where(u => u.WarehouseId == warehouseId.Value);
        if (!string.IsNullOrWhiteSpace(type)) q = q.Where(u => u.Type == type.Trim());
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(u => u.Status == status.Trim());
        if (!string.IsNullOrWhiteSpace(barcode)) q = q.Where(u => u.Barcode.Contains(barcode.Trim()));

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(u => u.CreatedAt).Skip((p - 1) * size).Take(size).ToListAsync(ct);

        var dtos = items.Select(u => new PackagingUnitDto(
            u.Id,
            u.Type,
            u.Barcode,
            u.ParentId,
            u.Parent?.Barcode,
            u.ChildUnits.Count,
            u.ItemId,
            u.Item?.Sku,
            u.Item?.NameEn,
            u.ProductVariantId,
            u.ProductVariant?.VariantSku,
            u.BatchId,
            u.Batch?.Number,
            u.Quantity,
            u.UomId,
            u.Uom?.Code ?? string.Empty,
            u.WarehouseId,
            u.Warehouse?.Name ?? string.Empty,
            u.LocationId,
            u.Location?.Barcode ?? string.Empty,
            u.Status,
            u.IsOpened,
            u.OpenedAt,
            u.OpenedByUserId,
            u.Notes)).ToList();

        return Ok(new PagedResult<PackagingUnitDto>(dtos, total, p, size));
    }

    [HttpPost("pallet"), HasPermission("Packaging.Create")]
    public async Task<ActionResult<PackagingUnitDto>> CreatePallet([FromBody] CreatePalletRequest req, CancellationToken ct) =>
        Ok(await packagingService.CreatePalletAsync(req, ct));

    [HttpPost("{palletId:guid}/add-carton"), HasPermission("Packaging.Create")]
    public async Task<ActionResult<PackagingUnitDto>> AddCarton(Guid palletId, [FromBody] AddCartonToPalletRequest req, CancellationToken ct) =>
        Ok(await packagingService.AddCartonToPalletAsync(palletId, req, ct));

    [HttpPost("open-carton"), HasPermission("Packaging.Edit")]
    public async Task<ActionResult<PackagingUnitDto>> OpenCarton([FromBody] OpenCartonRequest req, CancellationToken ct) =>
        Ok(await packagingService.OpenCartonAsync(req, ct));

    [HttpPost("move"), HasPermission("Packaging.Move")]
    public async Task<ActionResult<PackagingUnitDto>> MovePackagingUnit([FromBody] MovePackagingUnitRequest req, CancellationToken ct) =>
        Ok(await packagingService.MovePackagingUnitAsync(req, ct));

    [HttpGet("policy"), HasPermission("Packaging.View")]
    public async Task<ActionResult<PackagingPolicyDto>> GetPolicy([FromQuery] Guid? warehouseId, CancellationToken ct) =>
        Ok(await packagingService.GetPolicyAsync(warehouseId, ct));

    [HttpPut("policy"), HasPermission("Packaging.Admin")]
    public async Task<ActionResult<PackagingPolicyDto>> UpdatePolicy([FromBody] PackagingPolicyDto dto, CancellationToken ct) =>
        Ok(await packagingService.UpdatePolicyAsync(dto, ct));
}
