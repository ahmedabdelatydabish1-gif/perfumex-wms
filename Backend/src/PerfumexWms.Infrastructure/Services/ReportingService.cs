using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Reports;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ReportingService(AppDbContext db, ICurrentUser currentUser) : IReportingService
{
    private const int MaximumReportRows = 5000;

    private static int GetPageSize(ReportFilterDto filter) =>
        filter.PageSize > 0 ? Math.Min(filter.PageSize, MaximumReportRows) : 100;
    public async Task<IReadOnlyList<InventoryReportRowDto>> GetInventoryReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var query = db.StockBalances
            .AsNoTracking()
            .Include(sb => sb.Item).ThenInclude(i => i.Brand)
            .Include(sb => sb.Item).ThenInclude(i => i.Category)
            .Include(sb => sb.Warehouse)
            .Include(sb => sb.Location)
            .Include(sb => sb.Batch)
            .AsQueryable();

        if (filter.WarehouseId.HasValue)
            query = query.Where(sb => sb.WarehouseId == filter.WarehouseId.Value);
        if (filter.BrandId.HasValue)
            query = query.Where(sb => sb.Item.BrandId == filter.BrandId.Value);
        if (!string.IsNullOrWhiteSpace(filter.Sku))
            query = query.Where(sb => sb.Item.Sku.Contains(filter.Sku.Trim()));
        if (!string.IsNullOrWhiteSpace(filter.BatchNumber))
            query = query.Where(sb => sb.Batch != null && sb.Batch.Number.Contains(filter.BatchNumber.Trim()));
        if (!string.IsNullOrWhiteSpace(filter.Status))
            query = query.Where(sb => (sb.StockStatus == null ? "Available" : sb.StockStatus.Code) == filter.Status); // StockBalance.Status is computed from StockStatus.Code

        var list = await query
            .OrderBy(sb => sb.Item.Sku)
            .Take(GetPageSize(filter))
            .ToListAsync(ct);

        return list.Select(sb => new InventoryReportRowDto(
            sb.ItemId,
            sb.Item.Sku,
            sb.Item.NameEn,
            sb.Item.Brand?.NameEn ?? "غير محدد",
            sb.Item.Category?.NameEn ?? "غير مصنف",
            sb.Warehouse.Name,
            sb.Location.Code,
            sb.Batch?.BatchNumber,
            null,
            sb.Status,
            "Good",
            sb.OnHandQuantity,
            sb.ReservedQuantity,
            sb.AvailableQuantity,
            sb.Uom?.Code ?? "EA")).ToList();
    }

    public async Task<IReadOnlyList<InventoryAgingReportRowDto>> GetInventoryAgingReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var batchQuery = db.Batches
            .AsNoTracking()
            .Include(b => b.Item)
            .Where(b => b.ExpiryDate.HasValue)
            .AsQueryable();

        if (filter.StartDate.HasValue)
            batchQuery = batchQuery.Where(b => b.ExpiryDate!.Value >= filter.StartDate.Value.Date);
        if (filter.EndDate.HasValue)
            batchQuery = batchQuery.Where(b => b.ExpiryDate!.Value < filter.EndDate.Value.Date.AddDays(1));
        if (!string.IsNullOrWhiteSpace(filter.Sku))
            batchQuery = batchQuery.Where(b => b.Item.Sku.Contains(filter.Sku.Trim()));
        if (!string.IsNullOrWhiteSpace(filter.BatchNumber))
            batchQuery = batchQuery.Where(b => b.Number.Contains(filter.BatchNumber.Trim()));

        var batches = await batchQuery
            .OrderBy(b => b.ExpiryDate)
            .Take(GetPageSize(filter))
            .ToListAsync(ct);

        var today = DateTime.UtcNow.Date;
        return batches.Select(b => {
            var days = (b.ExpiryDate!.Value.Date - today).Days;
            var risk = days < 0 ? "Expired" : days < 60 ? "Critical (<60d)" : days < 180 ? "Medium (<180d)" : "Low";
            return new InventoryAgingReportRowDto(
                b.Item.Sku,
                b.Item.NameEn,
                b.BatchNumber,
                b.ExpiryDate,
                days,
                b.TotalQuantity,
                "غير محدد",
                risk);
        }).ToList();
    }

    public async Task<IReadOnlyList<BrandAuthenticityReportRowDto>> GetBrandAuthenticityReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var brands = await db.Brands.AsNoTracking().Include(b => b.Items).OrderBy(b => b.Name).Take(GetPageSize(filter)).ToListAsync(ct);
        return brands.Select(b => new BrandAuthenticityReportRowDto(
            b.NameEn,
            b.CountryOfOrigin ?? "غير محدد",
            b.Items.Count,
            null,
            null,
            null)).ToList();
    }

    public async Task<IReadOnlyList<InboundReportRowDto>> GetInboundReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var grnQuery = db.Grns.AsNoTracking()
            .Include(g => g.Asn)
            .Include(g => g.Supplier)
            .AsQueryable();

        if (filter.StartDate.HasValue)
            grnQuery = grnQuery.Where(g => g.ReceivedAt >= filter.StartDate.Value.Date);
        if (filter.EndDate.HasValue)
            grnQuery = grnQuery.Where(g => g.ReceivedAt < filter.EndDate.Value.Date.AddDays(1));
        if (filter.SupplierId.HasValue)
            grnQuery = grnQuery.Where(g => g.SupplierId == filter.SupplierId.Value);

        var grns = await grnQuery
            .OrderByDescending(g => g.ReceivedAt)
            .Take(GetPageSize(filter))
            .ToListAsync(ct);

        return grns.Select(g => new InboundReportRowDto(
            g.Asn?.AsnNumber ?? "DIRECT",
            g.GrnNumber,
            g.Supplier?.NameEn ?? "غير محدد",
            g.ReceivedAt,
            g.TotalExpectedQuantity,
            g.TotalReceivedQuantity,
            g.TotalVarianceQuantity,
            null,
            g.TotalExpectedQuantity > 0 ? (g.TotalVarianceQuantity / g.TotalExpectedQuantity) * 100 : 0)).ToList();
    }

    public async Task<IReadOnlyList<OutboundReportRowDto>> GetOutboundReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var orderQuery = db.SalesOrders.AsNoTracking()
            .Include(o => o.Customer)
            .AsQueryable();

        if (filter.StartDate.HasValue)
        {
            var start = new DateTimeOffset(DateTime.SpecifyKind(filter.StartDate.Value.Date, DateTimeKind.Utc));
            orderQuery = orderQuery.Where(o => o.OrderDate >= start);
        }
        if (filter.EndDate.HasValue)
        {
            var end = new DateTimeOffset(DateTime.SpecifyKind(filter.EndDate.Value.Date.AddDays(1), DateTimeKind.Utc));
            orderQuery = orderQuery.Where(o => o.OrderDate < end);
        }

        var orders = await orderQuery
            .OrderByDescending(o => o.OrderDate)
            .Take(GetPageSize(filter))
            .ToListAsync(ct);

        return orders.Select(o => new OutboundReportRowDto(
            o.OrderNumber,
            o.Customer?.NameEn ?? "غير محدد",
            o.OrderDate.UtcDateTime,
            o.Status.ToString(),
            o.TotalLinesCount,
            null,
            null,
            null)).ToList();
    }

    public async Task<IReadOnlyList<TransferReportRowDto>> GetTransferReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var transferQuery = db.InterWarehouseTransfers.AsNoTracking()
            .Include(t => t.SourceWarehouse)
            .Include(t => t.DestinationWarehouse)
            .AsQueryable();

        if (filter.StartDate.HasValue)
            transferQuery = transferQuery.Where(t => t.CreatedAt >= filter.StartDate.Value.Date);
        if (filter.EndDate.HasValue)
            transferQuery = transferQuery.Where(t => t.CreatedAt < filter.EndDate.Value.Date.AddDays(1));
        if (!string.IsNullOrWhiteSpace(filter.Status))
            transferQuery = transferQuery.Where(t => t.Status == filter.Status);

        var transfers = await transferQuery
            .OrderByDescending(t => t.CreatedAt)
            .Take(GetPageSize(filter))
            .ToListAsync(ct);

        return transfers.Select(t => new TransferReportRowDto(
            t.TransferNumber,
            t.SourceWarehouse?.Name ?? "غير محدد",
            t.DestinationWarehouse?.Name ?? "غير محدد",
            t.Status,
            t.TotalQuantity,
            t.VarianceQuantity,
            t.CreatedAt)).ToList();
    }

    public async Task<IReadOnlyList<PerfumeOpsReportRowDto>> GetPerfumeOpsReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var decantingQuery = db.DecantingOrders.AsNoTracking()
            .Include(d => d.SourceItem)
            .AsQueryable();

        if (filter.StartDate.HasValue)
            decantingQuery = decantingQuery.Where(d => d.CreatedAt >= filter.StartDate.Value.Date);
        if (filter.EndDate.HasValue)
            decantingQuery = decantingQuery.Where(d => d.CreatedAt < filter.EndDate.Value.Date.AddDays(1));
        if (!string.IsNullOrWhiteSpace(filter.Sku))
            decantingQuery = decantingQuery.Where(d => d.SourceItem != null && d.SourceItem.Sku.Contains(filter.Sku.Trim()));

        var decantings = await decantingQuery
            .OrderByDescending(d => d.CreatedAt)
            .Take(GetPageSize(filter))
            .ToListAsync(ct);

        return decantings.Select(d => new PerfumeOpsReportRowDto(
            "Decanting",
            d.OrderNumber,
            d.SourceItem?.Sku ?? "غير محدد",
            d.PlannedSourceQuantity,
            d.ActualSourceQuantity - d.TotalLossQuantity,
            d.TotalLossQuantity,
            d.LossPercentage,
            d.CreatedAt)).ToList();
    }

    public async Task<IReadOnlyList<WarehouseReportRowDto>> GetWarehouseReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var warehouses = await db.Warehouses.AsNoTracking()
            .Include(w => w.Locations)
            .OrderBy(w => w.Name)
            .Take(GetPageSize(filter))
            .ToListAsync(ct);

        return warehouses.Select(w => new WarehouseReportRowDto(
            w.Name,
            w.Locations.Count,
            w.Locations.Count(l => l.OccupancyStatus == "Occupied"),
            w.Locations.Count > 0 ? (decimal)w.Locations.Count(l => l.OccupancyStatus == "Occupied") / w.Locations.Count * 100 : 0,
            null,
            null,
            null)).ToList();
    }

    public async Task<IReadOnlyList<CountingReportRowDto>> GetCountingReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var countQuery = db.CycleCounts.AsNoTracking()
            .Include(c => c.Warehouse)
            .AsQueryable();

        if (filter.StartDate.HasValue)
            countQuery = countQuery.Where(c => c.CreatedAt >= filter.StartDate.Value.Date);
        if (filter.EndDate.HasValue)
            countQuery = countQuery.Where(c => c.CreatedAt < filter.EndDate.Value.Date.AddDays(1));
        if (filter.WarehouseId.HasValue)
            countQuery = countQuery.Where(c => c.WarehouseId == filter.WarehouseId.Value);

        var counts = await countQuery
            .OrderByDescending(c => c.CreatedAt)
            .Take(GetPageSize(filter))
            .ToListAsync(ct);

        return counts.Select(c => new CountingReportRowDto(
            c.CountNumber,
            c.Warehouse?.Name ?? "غير محدد",
            c.ScopeType.ToString(),
            c.TotalItemsCounted,
            c.VarianceCount,
            c.TotalItemsCounted > 0 ? (decimal)(c.TotalItemsCounted - c.VarianceCount) / c.TotalItemsCounted * 100 : 100,
            c.CompletedAt ?? c.CreatedAt)).ToList();
    }

    public async Task<IReadOnlyList<LaborReportRowDto>> GetLaborReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var users = await db.Users.AsNoTracking().OrderBy(u => u.Username).Take(GetPageSize(filter)).ToListAsync(ct);
        return users.Select(u => new LaborReportRowDto(
            u.Username,
            null,
            null,
            null,
            null,
            null)).ToList();
    }
}
