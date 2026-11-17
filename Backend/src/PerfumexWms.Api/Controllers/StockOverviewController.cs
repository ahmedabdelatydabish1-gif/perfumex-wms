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

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/stock"), Authorize(Policy = "FullSession")]
public sealed class StockOverviewController(
    AppDbContext db,
    IStockStatusService stockStatusService) : ControllerBase
{
    // P7-13 Stock Overview API
    [HttpGet("overview"), HasPermission("Inventory.View")]
    public async Task<ActionResult<PagedResult<StockOverviewDto>>> GetStockOverview([FromQuery] StockOverviewFilter filter, CancellationToken ct)
    {
        var p = Math.Max(1, filter.Page);
        var size = Math.Clamp(filter.PageSize, 1, 100);

        var q = db.StockBalances
            .AsNoTracking()
            .Include(b => b.Item).ThenInclude(i => i.Brand)
            .Include(b => b.ProductVariant)
            .Include(b => b.Warehouse)
            .Include(b => b.Location)
            .Include(b => b.Batch)
            .Include(b => b.Serial)
            .Include(b => b.Uom)
            .Include(b => b.StockStatus)
            .Include(b => b.ProductCondition)
            .AsQueryable();

        if (filter.WarehouseId.HasValue) q = q.Where(b => b.WarehouseId == filter.WarehouseId.Value);
        if (filter.LocationId.HasValue) q = q.Where(b => b.LocationId == filter.LocationId.Value);
        if (filter.BrandId.HasValue) q = q.Where(b => b.Item.BrandId == filter.BrandId.Value);
        if (filter.ItemId.HasValue) q = q.Where(b => b.ItemId == filter.ItemId.Value);
        if (filter.ProductVariantId.HasValue) q = q.Where(b => b.ProductVariantId == filter.ProductVariantId.Value);
        if (filter.BatchId.HasValue) q = q.Where(b => b.BatchId == filter.BatchId.Value);
        if (filter.StockStatusId.HasValue) q = q.Where(b => b.StockStatusId == filter.StockStatusId.Value);
        if (!string.IsNullOrWhiteSpace(filter.SerialNumber))
            q = q.Where(b => b.Serial != null && b.Serial.Number.Contains(filter.SerialNumber.Trim()));

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var s = filter.Search.Trim();
            q = q.Where(b => b.Item.Sku.Contains(s) || (b.Item.NameEn != null && b.Item.NameEn.Contains(s)) ||
                             (b.Location.Barcode.Contains(s)) || (b.Batch != null && b.Batch.Number.Contains(s)));
        }

        var total = await q.CountAsync(ct);
        var items = await q.OrderBy(b => b.Item.Sku).ThenBy(b => b.Location.Barcode)
            .Skip((p - 1) * size).Take(size).ToListAsync(ct);

        var dtoList = items.Select(b => new StockOverviewDto(
            b.Id,
            b.ItemId,
            b.Item?.Sku ?? string.Empty,
            b.Item?.NameEn ?? string.Empty,
            b.Item?.NameAr,
            b.Item?.BrandId,
            b.Item?.Brand?.Name,
            b.ProductVariantId,
            b.ProductVariant?.VariantSku,
            b.WarehouseId,
            b.Warehouse?.Name ?? string.Empty,
            b.LocationId,
            b.Location?.Barcode ?? string.Empty,
            b.BatchId,
            b.Batch?.Number,
            b.Batch?.ExpiryDate,
            b.SerialId,
            b.Serial?.Number,
            b.UomId,
            b.Uom?.Code ?? string.Empty,
            b.StockStatusId,
            b.StockStatus?.Code ?? string.Empty,
            b.StockStatus?.Name ?? string.Empty,
            b.StockStatus?.IsAvailable ?? false,
            b.ProductConditionId,
            b.ProductCondition?.Name,
            b.Quantity,
            b.AllocatedQuantity,
            b.AvailableQuantity,
            b.StockStatus?.Code == StockStatus.Quarantined ? b.Quantity : 0,
            b.StockStatus?.Code == StockStatus.Damaged ? b.Quantity : 0,
            b.StockStatus?.Code == StockStatus.InTransit ? b.Quantity : 0)).ToList();

        return Ok(new PagedResult<StockOverviewDto>(dtoList, total, p, size));
    }

    // P7-15 Stock Ledger API
    [HttpGet("ledger"), HasPermission("Inventory.View")]
    public async Task<ActionResult<PagedResult<StockLedgerDto>>> GetStockLedger([FromQuery] StockLedgerFilter filter, CancellationToken ct)
    {
        var p = Math.Max(1, filter.Page);
        var size = Math.Clamp(filter.PageSize, 1, 100);

        var q = db.StockLedgers
            .AsNoTracking()
            .Include(l => l.Transaction)
            .Include(l => l.Item)
            .Include(l => l.Brand)
            .Include(l => l.ProductVariant)
            .Include(l => l.Warehouse)
            .Include(l => l.Location)
            .Include(l => l.Batch)
            .Include(l => l.Serial)
            .Include(l => l.StockStatus)
            .Include(l => l.Uom)
            .AsQueryable();

        if (filter.WarehouseId.HasValue) q = q.Where(l => l.WarehouseId == filter.WarehouseId.Value);
        if (filter.LocationId.HasValue) q = q.Where(l => l.LocationId == filter.LocationId.Value);
        if (filter.ItemId.HasValue) q = q.Where(l => l.ItemId == filter.ItemId.Value);
        if (!string.IsNullOrWhiteSpace(filter.Sku)) q = q.Where(l => l.Item.Sku.Contains(filter.Sku.Trim()));
        if (!string.IsNullOrWhiteSpace(filter.TransactionType)) q = q.Where(l => l.TransactionType == filter.TransactionType.Trim());
        if (!string.IsNullOrWhiteSpace(filter.DocumentRef)) q = q.Where(l => l.DocumentRef != null && l.DocumentRef.Contains(filter.DocumentRef.Trim()));
        if (filter.FromDate.HasValue) q = q.Where(l => l.Timestamp >= filter.FromDate.Value);
        if (filter.ToDate.HasValue) q = q.Where(l => l.Timestamp <= filter.ToDate.Value);

        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(l => l.Timestamp)
            .Skip((p - 1) * size).Take(size).ToListAsync(ct);

        var dtoList = items.Select(l => new StockLedgerDto(
            l.Id,
            l.TransactionId,
            l.Transaction?.TransactionNumber ?? string.Empty,
            l.TransactionType,
            l.DocumentRef,
            l.ItemId,
            l.Item?.Sku ?? string.Empty,
            l.Item?.NameEn ?? string.Empty,
            l.BrandId,
            l.Brand?.Name,
            l.ProductVariantId,
            l.ProductVariant?.VariantSku,
            l.WarehouseId,
            l.Warehouse?.Name ?? string.Empty,
            l.LocationId,
            l.Location?.Barcode ?? string.Empty,
            l.BatchId,
            l.Batch?.Number,
            l.SerialId,
            l.Serial?.Number,
            l.StockStatusId,
            l.StockStatus?.Code ?? string.Empty,
            l.UomId,
            l.Uom?.Code ?? string.Empty,
            l.QuantityDelta,
            l.BalanceBefore,
            l.BalanceAfter,
            l.Timestamp,
            l.UserId,
            l.Reason,
            l.ApprovalRef,
            l.IsReversal,
            l.ReversedLedgerId,
            l.Notes)).ToList();

        return Ok(new PagedResult<StockLedgerDto>(dtoList, total, p, size));
    }

    // P7-16 & P7-17 Stock Status Change
    [HttpPost("status-change/request"), HasPermission("Inventory.StatusChange")]
    public async Task<ActionResult<StockStatusChangeRequestDto>> RequestStatusChange([FromBody] CreateStockStatusChangeRequest request, CancellationToken ct)
    {
        var result = await stockStatusService.RequestStatusChangeAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("status-change/{id:guid}/review"), HasPermission("Inventory.ApproveStatusChange")]
    public async Task<ActionResult<StockStatusChangeRequestDto>> ReviewStatusChange(Guid id, [FromBody] ApproveStockStatusRequest request, CancellationToken ct)
    {
        var result = await stockStatusService.ApproveOrRejectStatusChangeAsync(id, request, ct);
        return Ok(result);
    }

    [HttpGet("quarantine"), HasPermission("Inventory.View")]
    public async Task<ActionResult<IReadOnlyList<QuarantineStockDto>>> GetQuarantineStock([FromQuery] Guid? warehouseId, CancellationToken ct)
    {
        var list = await stockStatusService.GetQuarantineStockAsync(warehouseId, ct);
        return Ok(list);
    }
}
