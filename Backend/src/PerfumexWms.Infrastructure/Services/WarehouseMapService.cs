using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Warehouses;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>Moved from WarehouseMapController unchanged, so the screen and the AI tool read the same map.</summary>
public sealed class WarehouseMapService(AppDbContext db) : IWarehouseMapService
{
    public async Task<List<ZoneMapDto>> GetHeatmapAsync(Guid warehouseId, CancellationToken ct = default)
    {
        var zones = await db.Zones.AsNoTracking().Where(z => z.WarehouseId == warehouseId).ToListAsync(ct);
        var locs = await db.Locations.AsNoTracking().Where(l => l.WarehouseId == warehouseId).ToListAsync(ct);

        // tasks20 T139 (F18): the fill comes from the stock on the location (v1 read UsedCapacity, which no movement updates,
        // so a full warehouse looked empty) and the tasks are the open tasks from or to it (v1 showed 0 or a fixed 2).
        var onHand = await db.StockBalances.AsNoTracking().Where(b => b.WarehouseId == warehouseId && b.Quantity > 0)
            .GroupBy(b => b.LocationId).Select(g => new { g.Key, Qty = g.Sum(b => b.Quantity) }).ToDictionaryAsync(x => x.Key, x => x.Qty, ct);
        var closed = new[] { PerfumexWms.Domain.Tasks.TaskStatus.Completed, PerfumexWms.Domain.Tasks.TaskStatus.Cancelled, PerfumexWms.Domain.Tasks.TaskStatus.Failed };
        var tasks = await db.WarehouseTasks.AsNoTracking().Where(t => t.WarehouseId == warehouseId && !closed.Contains(t.Status))
            .Select(t => new { t.SourceLocationId, t.DestinationLocationId }).ToListAsync(ct);
        var openTasks = tasks.SelectMany(t => new[] { t.SourceLocationId, t.DestinationLocationId }).Where(id => id != null)
            .GroupBy(id => id!.Value).ToDictionary(g => g.Key, g => g.Count());
        var now = DateTime.UtcNow;

        var result = new List<ZoneMapDto>();
        int xCoord = 0;
        foreach (var z in zones)
        {
            var zoneLocs = locs.Where(l => l.ZoneId == z.Id).OrderBy(l => l.Code, StringComparer.Ordinal).ToList();
            int yCoord = 0;
            var nodes = zoneLocs.Select(l =>
            {
                yCoord++;
                var qty = onHand.GetValueOrDefault(l.Id);
                // Without a capacity the fill is 0 when empty and 100 when anything is there (held, not measured).
                var percent = l.Capacity is > 0 ? Math.Min(100m, Math.Round(qty / l.Capacity.Value * 100m, 1)) : (qty > 0 ? 100m : 0m);
                return new WarehouseMapNode(l.Id, l.Code, l.Barcode, l.StorageType, l.Status, percent, qty, l.Capacity ?? 0m,
                    openTasks.GetValueOrDefault(l.Id), now, xCoord, yCoord);
            }).ToList();

            xCoord++;
            result.Add(new ZoneMapDto(z.Id, z.Code, z.Name, z.Type, nodes));
        }

        return result;
    }
}
