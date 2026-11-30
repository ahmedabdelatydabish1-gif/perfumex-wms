using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>Flammable quantity per zone against the zone's limit (tasks20 T138): warn from 80%, refuse above the limit.</summary>
public sealed class HazardLimitService(AppDbContext db) : IHazardLimitService
{
    public const decimal WarningShare = 0.8m;

    public async Task<HazardLoadDto> CheckAsync(Guid zoneId, decimal incoming, CancellationToken ct = default)
    {
        var zone = await db.Zones.AsNoTracking().FirstOrDefaultAsync(z => z.Id == zoneId, ct) ?? throw new NotFoundException("Zone", zoneId);
        var current = await (from b in db.StockBalances.AsNoTracking()
                             join l in db.Locations.AsNoTracking() on b.LocationId equals l.Id
                             join i in db.Items.AsNoTracking() on b.ItemId equals i.Id
                             where l.ZoneId == zoneId && b.Quantity > 0 && (i.IsFlammable || i.StorageType == "Flammable")
                             select b.Quantity).SumAsync(ct);
        var after = current + Math.Max(0, incoming);
        if (zone.MaxFlammableQuantity is not { } limit)
            return new HazardLoadDto(zone.Id, zone.Code, null, current, incoming, after, null, "NoLimit");
        var percent = limit == 0 ? (after > 0 ? 100m : 0m) : Math.Round(after / limit * 100m, 1);
        var level = after > limit ? "Exceeded" : after >= limit * WarningShare ? "Warning" : "Ok";
        return new HazardLoadDto(zone.Id, zone.Code, limit, current, incoming, after, percent, level);
    }
}
