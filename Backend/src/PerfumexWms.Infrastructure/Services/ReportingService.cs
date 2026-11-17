using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Reports;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ReportingService(AppDbContext db, ICurrentUser currentUser) : IReportingService
{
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
            query = query.Where(sb => sb.Batch != null && sb.Batch.BatchNumber.Contains(filter.BatchNumber.Trim()));
        if (!string.IsNullOrWhiteSpace(filter.Status))
            query = query.Where(sb => sb.Status == filter.Status);

        var list = await query
            .OrderBy(sb => sb.Item.Sku)
            .Take(filter.PageSize > 0 ? filter.PageSize : 100)
            .ToListAsync(ct);

        return list.Select(sb => new InventoryReportRowDto(
            sb.ItemId,
            sb.Item.Sku,
            sb.Item.NameEn,
            sb.Item.Brand?.NameEn ?? "Unknown",
            sb.Item.Category?.NameEn ?? "Uncategorized",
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
        var batches = await db.Batches
            .AsNoTracking()
            .Include(b => b.Item)
            
            .Where(b => b.ExpiryDate.HasValue)
            .OrderBy(b => b.ExpiryDate)
            .Take(100)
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
                "Main",
                risk);
        }).ToList();
    }

    public async Task<IReadOnlyList<BrandAuthenticityReportRowDto>> GetBrandAuthenticityReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var brands = await db.Brands.AsNoTracking().Include(b => b.Items).ToListAsync(ct);
        return brands.Select(b => new BrandAuthenticityReportRowDto(
            b.NameEn,
            b.CountryOfOrigin ?? "N/A",
            b.Items.Count,
            b.Items.Count(i => i.TrackingMethod != null && i.TrackingMethod.Code == "Batch"),
            0,
            0)).ToList();
    }

    public async Task<IReadOnlyList<InboundReportRowDto>> GetInboundReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var grns = await db.Grns.AsNoTracking()
            .Include(g => g.Asn)
            .Include(g => g.Supplier)
            .OrderByDescending(g => g.CreatedAt)
            .Take(100)
            .ToListAsync(ct);

        return grns.Select(g => new InboundReportRowDto(
            g.Asn?.AsnNumber ?? "DIRECT",
            g.GrnNumber,
            g.Supplier?.NameEn ?? "Unknown",
            g.CreatedAt,
            g.TotalExpectedQuantity,
            g.TotalReceivedQuantity,
            g.TotalVarianceQuantity,
            "Accepted",
            g.TotalExpectedQuantity > 0 ? (g.TotalVarianceQuantity / g.TotalExpectedQuantity) * 100 : 0)).ToList();
    }

    public async Task<IReadOnlyList<OutboundReportRowDto>> GetOutboundReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var orders = await db.SalesOrders.AsNoTracking()
            .Include(o => o.Customer)
            .OrderByDescending(o => o.CreatedAt)
            .Take(100)
            .ToListAsync(ct);

        return orders.Select(o => new OutboundReportRowDto(
            o.OrderNumber,
            o.Customer?.NameEn ?? "B2B Customer",
            o.OrderDate.UtcDateTime,
            o.Status.ToString(),
            o.TotalLinesCount,
            o.TotalLinesCount,
            0,
            (o.RequestedDeliveryDate.HasValue ? o.RequestedDeliveryDate.Value.UtcDateTime : (DateTime?)null))).ToList();
    }

    public async Task<IReadOnlyList<TransferReportRowDto>> GetTransferReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var transfers = await db.InterWarehouseTransfers.AsNoTracking()
            .Include(t => t.SourceWarehouse)
            .Include(t => t.DestinationWarehouse)
            .OrderByDescending(t => t.CreatedAt)
            .Take(100)
            .ToListAsync(ct);

        return transfers.Select(t => new TransferReportRowDto(
            t.TransferNumber,
            t.SourceWarehouse?.Name ?? "Source",
            t.DestinationWarehouse?.Name ?? "Dest",
            t.Status,
            t.TotalQuantity,
            t.VarianceQuantity,
            t.CreatedAt)).ToList();
    }

    public async Task<IReadOnlyList<PerfumeOpsReportRowDto>> GetPerfumeOpsReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var decantings = await db.DecantingOrders.AsNoTracking()
            .Include(d => d.SourceItem)
            .OrderByDescending(d => d.CreatedAt)
            .Take(100)
            .ToListAsync(ct);

        return decantings.Select(d => new PerfumeOpsReportRowDto(
            "Decanting",
            d.OrderNumber,
            d.SourceItem?.Sku ?? "BULK-PERFUME",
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
            .ToListAsync(ct);

        return warehouses.Select(w => new WarehouseReportRowDto(
            w.Name,
            w.Locations.Count,
            w.Locations.Count(l => l.OccupancyStatus == "Occupied"),
            w.Locations.Count > 0 ? (decimal)w.Locations.Count(l => l.OccupancyStatus == "Occupied") / w.Locations.Count * 100 : 0,
            21.5m,
            45.0m,
            0)).ToList();
    }

    public async Task<IReadOnlyList<CountingReportRowDto>> GetCountingReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var counts = await db.CycleCounts.AsNoTracking()
            .Include(c => c.Warehouse)
            .OrderByDescending(c => c.CreatedAt)
            .Take(100)
            .ToListAsync(ct);

        return counts.Select(c => new CountingReportRowDto(
            c.CountNumber,
            c.Warehouse?.Name ?? "Main",
            c.ScopeType.ToString(),
            c.TotalItemsCounted,
            c.VarianceCount,
            c.TotalItemsCounted > 0 ? (decimal)(c.TotalItemsCounted - c.VarianceCount) / c.TotalItemsCounted * 100 : 100,
            c.CompletedAt ?? c.CreatedAt)).ToList();
    }

    public async Task<IReadOnlyList<LaborReportRowDto>> GetLaborReportAsync(ReportFilterDto filter, CancellationToken ct = default)
    {
        var users = await db.Users.AsNoTracking().Take(50).ToListAsync(ct);
        return users.Select(u => new LaborReportRowDto(
            u.Username,
            124,
            40.0,
            14.2,
            99.2m,
            0)).ToList();
    }
}
