using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Platform;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class GlobalSearchService(AppDbContext db) : IGlobalSearchService
{
    public async Task<IReadOnlyList<GlobalSearchResultDto>> SearchAsync(string term, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(term)) return [];
        var cleanTerm = term.Trim().ToLower();
        var results = new List<GlobalSearchResultDto>();

        // Search Items
        var items = await db.Items.AsNoTracking()
            .Where(i => i.Sku.ToLower().Contains(cleanTerm) || i.NameEn.ToLower().Contains(cleanTerm) || i.NameAr.ToLower().Contains(cleanTerm))
            .Take(5)
            .ToListAsync(ct);
        results.AddRange(items.Select(i => new GlobalSearchResultDto("Item", i.Sku, $"{i.NameEn} ({i.NameAr})", $"SKU: {i.Sku}", $"/master-data/items/{i.Id}")));

        // Search Batches
        var batches = await db.Batches.AsNoTracking()
            .Where(b => b.Number.ToLower().Contains(cleanTerm)) // BatchNumber is an unmapped alias of Number
            .Take(5)
            .ToListAsync(ct);
        results.AddRange(batches.Select(b => new GlobalSearchResultDto("Batch", b.BatchNumber, $"Batch: {b.BatchNumber}", $"Status: {b.QcStatus}", $"/inventory/batches/{b.Id}")));

        // Search Locations
        var locs = await db.Locations.AsNoTracking()
            .Where(l => l.Code.ToLower().Contains(cleanTerm) || l.Barcode.ToLower().Contains(cleanTerm))
            .Take(5)
            .ToListAsync(ct);
        results.AddRange(locs.Select(l => new GlobalSearchResultDto("Location", l.Code, $"Location: {l.Code}", $"Zone / Type: {l.OccupancyStatus}", $"/master-data/locations/{l.Id}")));

        return results;
    }
}
