using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Warehouses;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Warehouses;

public interface ICapacityService
{
    Task<List<LocationCapacityStatusDto>> GetOccupancyStatusAsync(Guid? warehouseId, Guid? zoneId, CancellationToken ct = default);
    Task<bool> CanAccommodateAsync(Guid locationId, decimal additionalVolume, decimal additionalWeight, CancellationToken ct = default);
}

public sealed class CapacityService(AppDbContext db) : ICapacityService
{
    public async Task<List<LocationCapacityStatusDto>> GetOccupancyStatusAsync(Guid? warehouseId, Guid? zoneId, CancellationToken ct = default)
    {
        var q = db.Locations.AsNoTracking().Include(l => l.Warehouse).Include(l => l.Zone).AsQueryable();
        if (warehouseId.HasValue) q = q.Where(l => l.WarehouseId == warehouseId.Value);
        if (zoneId.HasValue) q = q.Where(l => l.ZoneId == zoneId.Value);

        var list = await q.ToListAsync(ct);
        return list.Select(l =>
        {
            var cap = l.Capacity ?? 100m;
            var maxW = l.MaxWeight ?? 1000m;
            var used = l.UsedCapacity;
            var avail = Math.Max(0m, cap - used);
            var pct = cap > 0 ? (used / cap) * 100m : 0m;
            var isOver = used > cap || l.UsedWeight > maxW;
            var isAlert = pct >= 85m || isOver;

            return new LocationCapacityStatusDto(
                l.Id,
                l.Code,
                l.Warehouse?.Name ?? "Main Warehouse",
                l.Zone?.Name ?? "General",
                cap,
                used,
                avail,
                Math.Round(pct, 1),
                maxW,
                l.UsedWeight,
                l.Status,
                isOver,
                isAlert
            );
        }).ToList();
    }

    public async Task<bool> CanAccommodateAsync(Guid locationId, decimal additionalVolume, decimal additionalWeight, CancellationToken ct = default)
    {
        var loc = await db.Locations.FirstOrDefaultAsync(l => l.Id == locationId, ct);
        if (loc == null) return false;

        var cap = loc.Capacity ?? decimal.MaxValue;
        var maxW = loc.MaxWeight ?? decimal.MaxValue;

        if (loc.UsedCapacity + additionalVolume > cap) return false;
        if (loc.UsedWeight + additionalWeight > maxW) return false;

        return true;
    }
}
