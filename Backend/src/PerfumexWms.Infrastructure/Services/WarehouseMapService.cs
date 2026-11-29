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

        var result = new List<ZoneMapDto>();
        int xCoord = 0;
        foreach (var z in zones)
        {
            var zoneLocs = locs.Where(l => l.ZoneId == z.Id).ToList();
            int yCoord = 0;
            var nodes = zoneLocs.Select(l =>
            {
                yCoord++;
                return new WarehouseMapNode(
                    l.Id,
                    l.Code,
                    l.Barcode,
                    l.StorageType,
                    l.Status,
                    l.OccupancyPercent,
                    l.UsedCapacity,
                    l.Capacity ?? 100m,
                    l.Status == "Available" ? 0 : 2,
                    DateTime.UtcNow,
                    xCoord,
                    yCoord
                );
            }).ToList();

            xCoord++;
            result.Add(new ZoneMapDto(z.Id, z.Code, z.Name, z.Type, nodes));
        }

        return result;
    }
}
