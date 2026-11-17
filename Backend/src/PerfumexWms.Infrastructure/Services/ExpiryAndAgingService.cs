using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ExpiryAndAgingService(AppDbContext db) : IExpiryAndAgingService
{
    public async Task<ExpiryDashboardDto> GetExpiryDashboardAsync(Guid? warehouseId = null, CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var query = db.StockBalances
            .AsNoTracking()
            .Include(b => b.Batch)
            .Include(b => b.Item)
            .Where(b => b.BatchId != null && b.Batch!.ExpiryDate != null && b.Quantity > 0);

        if (warehouseId.HasValue)
            query = query.Where(b => b.WarehouseId == warehouseId.Value);

        var balances = await query.ToListAsync(cancellationToken);

        int totalActiveBatches = balances.Select(b => b.BatchId).Distinct().Count();

        decimal expiredQty = 0;
        int expiredCount = 0;
        decimal d0_30Qty = 0;
        int d0_30Count = 0;
        decimal d31_60Qty = 0;
        int d31_60Count = 0;
        decimal d61_90Qty = 0;
        int d61_90Count = 0;
        decimal d90PlusQty = 0;
        int d90PlusCount = 0;

        var expiringSoonList = new List<BatchDto>();

        foreach (var balance in balances)
        {
            var exp = balance.Batch!.ExpiryDate!.Value;
            var days = (exp - now).TotalDays;

            if (days <= 0)
            {
                expiredQty += balance.Quantity;
                expiredCount++;
            }
            else if (days <= 30)
            {
                d0_30Qty += balance.Quantity;
                d0_30Count++;
                if (expiringSoonList.All(b => b.Id != balance.BatchId!.Value))
                {
                    expiringSoonList.Add(new BatchDto(
                        balance.Batch.Id,
                        balance.Batch.Number,
                        balance.ItemId,
                        balance.Item?.Sku ?? string.Empty,
                        balance.Item?.NameEn ?? string.Empty,
                        balance.Item?.BrandId,
                        null, null, null, null, null,
                        balance.Batch.SupplierBatchCode,
                        balance.Batch.InternalBatchCode,
                        balance.Batch.ManufacturingDate,
                        balance.Batch.ExpiryDate,
                        balance.Batch.ReceivingDate,
                        balance.Batch.QcStatus,
                        balance.Batch.Status,
                        true,
                        balance.Batch.Notes));
                }
            }
            else if (days <= 60)
            {
                d31_60Qty += balance.Quantity;
                d31_60Count++;
            }
            else if (days <= 90)
            {
                d61_90Qty += balance.Quantity;
                d61_90Count++;
            }
            else
            {
                d90PlusQty += balance.Quantity;
                d90PlusCount++;
            }
        }

        var buckets = new List<AgingBucketDto>
        {
            new("Expired", expiredCount, expiredQty, expiredQty * 50),
            new("0-30 Days", d0_30Count, d0_30Qty, d0_30Qty * 50),
            new("31-60 Days", d31_60Count, d31_60Qty, d31_60Qty * 50),
            new("61-90 Days", d61_90Count, d61_90Qty, d61_90Qty * 50),
            new(">90 Days", d90PlusCount, d90PlusQty, d90PlusQty * 50)
        };

        return new ExpiryDashboardDto(
            totalActiveBatches,
            expiredCount,
            d0_30Count,
            expiredQty,
            d0_30Qty,
            buckets,
            expiringSoonList);
    }

    // P7-27 FEFO/FIFO batch selection service (respecting eligibility and item policy)
    public async Task<IReadOnlyList<FefoRecommendationDto>> GetFefoRecommendationsAsync(Guid itemId, decimal requiredQuantity, Guid? warehouseId = null, CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var query = db.StockBalances
            .AsNoTracking()
            .Include(b => b.Batch)
            .Include(b => b.Location)
            .Include(b => b.StockStatus)
            .Where(b => b.ItemId == itemId &&
                        b.StockStatus.IsAvailable &&
                        b.BatchId != null &&
                        b.Quantity > b.AllocatedQuantity);

        if (warehouseId.HasValue)
            query = query.Where(b => b.WarehouseId == warehouseId.Value);

        var balances = await query.ToListAsync(cancellationToken);

        // Sort by FEFO: First Expiring First Out, non-null expiry first, then batch receiving date
        var sorted = balances
            .Where(b => b.Batch?.ExpiryDate == null || b.Batch.ExpiryDate > now)
            .OrderBy(b => b.Batch?.ExpiryDate ?? DateTime.MaxValue)
            .ThenBy(b => b.Batch?.ReceivingDate ?? DateTime.MaxValue)
            .ToList();

        var recommendations = new List<FefoRecommendationDto>();
        decimal accumulated = 0;
        int priority = 1;

        foreach (var b in sorted)
        {
            var exp = b.Batch?.ExpiryDate;
            int days = exp.HasValue ? (int)(exp.Value - now).TotalDays : 999;
            decimal avail = b.Quantity - b.AllocatedQuantity;

            recommendations.Add(new FefoRecommendationDto(
                b.BatchId!.Value,
                b.Batch?.Number ?? "UNKNOWN",
                exp,
                days,
                avail,
                b.LocationId,
                b.Location?.Barcode ?? string.Empty,
                priority++));

            accumulated += avail;
            if (accumulated >= requiredQuantity) break;
        }

        return recommendations;
    }

    // P7-28 Daily job marking expired batches as Expired and updating stock status
    public async Task<int> ExecuteDailyExpiryCheckAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        var expiredBatches = await db.Batches
            .Where(b => b.ExpiryDate != null && b.ExpiryDate < now && b.Status != "Expired")
            .ToListAsync(cancellationToken);

        if (expiredBatches.Count == 0) return 0;

        var expiredStatus = await db.StockStatuses.FirstOrDefaultAsync(s => s.Code == StockStatus.Expired, cancellationToken);

        foreach (var b in expiredBatches)
        {
            b.SetStatus("Expired");

            if (expiredStatus != null)
            {
                var balances = await db.StockBalances
                    .Where(sb => sb.BatchId == b.Id && sb.StockStatusId != expiredStatus.Id)
                    .ToListAsync(cancellationToken);

                foreach (var sb in balances)
                {
                    sb.ChangeStatus(expiredStatus.Id);
                }
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        return expiredBatches.Count;
    }
}
