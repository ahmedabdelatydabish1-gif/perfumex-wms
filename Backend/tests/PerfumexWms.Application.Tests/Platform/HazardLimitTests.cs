using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Platform;

/// <summary>tasks20 T138 (F17): flammable quantity per zone; a warning before the limit, never above it.</summary>
public sealed class HazardLimitTests
{
    [Fact]
    public async Task The_load_warns_from_80_percent_and_putaway_skips_a_zone_it_would_overfill()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var wh = Guid.NewGuid();
        var full = new Zone(wh, "F1", "Flammable store 1", "Flammable");
        full.SetFlammableLimit(1000);
        var spare = new Zone(wh, "F2", "Flammable store 2", "Flammable");
        spare.SetFlammableLimit(5000);
        var a = new Location(wh, "F1-01", "F1 bay", "Flammable", zoneId: full.Id, capacity: 10000);
        var b = new Location(wh, "F2-01", "F2 bay", "Flammable", zoneId: spare.Id, capacity: 10000);
        var oil = new Item("OIL-1", "Oud oil", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        oil.SetStorageFlags(false, true, null);
        db.AddRange(full, spare, a, b, oil);
        db.StockBalances.Add(new StockBalance(wh, a.Id, oil.Id, Guid.NewGuid(), Guid.NewGuid(), 750));
        await db.SaveChangesAsync();
        var hazard = new HazardLimitService(db);

        Assert.Equal("Ok", (await hazard.CheckAsync(full.Id, 0)).Level);         // 75%
        Assert.Equal("Warning", (await hazard.CheckAsync(full.Id, 100)).Level);   // 85%
        var over = await hazard.CheckAsync(full.Id, 300);                         // 105%
        Assert.Equal(("Exceeded", 1050m, 105m), (over.Level, over.After, over.PercentAfter!.Value));

        // F1-01 comes first by code, but 300 more would exceed its zone: the suggestion is F2-01.
        var putaway = new PutawayService(db, null!, null!, new SystemCurrentUser());
        Assert.Equal(b.Id, await putaway.SuggestOptimalDestinationLocationAsync(wh, oil.Id, 300));
        Assert.Equal(a.Id, await putaway.SuggestOptimalDestinationLocationAsync(wh, oil.Id, 100));
    }
}
