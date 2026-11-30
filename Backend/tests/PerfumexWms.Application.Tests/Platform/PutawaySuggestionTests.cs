using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Platform;

/// <summary>Found in the gate run: the suggestion picked a temperature-controlled location for an Ambient item, and the
/// putaway scan then refused that same location (storage_type_incompatible). The suggestion now follows the scan's rule.</summary>
public class PutawaySuggestionTests
{
    [Fact]
    public async Task Suggests_a_location_the_putaway_scan_accepts()
    {
        using var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var warehouseId = Guid.NewGuid();
        // Ordered so the incompatible location comes first by aisle/rack/shelf/bin (all null) and by insertion.
        var cold = new Location(warehouseId, "T-01-01", "Cold room", "TemperatureControlled", capacity: 300);
        var ambient = new Location(warehouseId, "A-01-01", "Ambient slot", "Ambient", capacity: 500);
        db.Locations.AddRange(cold, ambient);
        var item = new Item("PF-1", "Amber Night", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), storageType: "Ambient");
        db.Items.Add(item);
        await db.SaveChangesAsync();

        var service = new PutawayService(db, null!, null!, new SystemCurrentUser());
        var suggested = await service.SuggestOptimalDestinationLocationAsync(warehouseId, item.Id, 100);

        Assert.Equal(ambient.Id, suggested);
    }

    [Fact]
    public async Task Prefers_a_location_of_the_item_own_storage_type()
    {
        using var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var warehouseId = Guid.NewGuid();
        var ambient = new Location(warehouseId, "A-01-01", "Ambient slot", "Ambient", capacity: 500);
        var cage = new Location(warehouseId, "F-01-01", "Flammable cage", "Flammable", capacity: 200);
        db.Locations.AddRange(ambient, cage);
        var item = new Item("OIL-1", "Oud oil", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), storageType: "Flammable");
        db.Items.Add(item);
        await db.SaveChangesAsync();

        var suggested = await new PutawayService(db, null!, null!, new SystemCurrentUser())
            .SuggestOptimalDestinationLocationAsync(warehouseId, item.Id, 50);

        Assert.Equal(cage.Id, suggested);
    }
}

/// <summary>tasks20 T137 (F16): flammable, high value and distance to the dock.</summary>
public class PutawayRuleTests
{
    private static async Task<(TestDbContext Db, PerfumexWms.Infrastructure.Services.PutawayService Service, Guid Wh, Dictionary<string, Guid> Loc)> SeedAsync()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var wh = Guid.NewGuid();
        var locations = new[]
        {
            new PerfumexWms.Domain.Warehouses.Location(wh, "A-03-01", "Far shelf", "Ambient", capacity: 500),
            new PerfumexWms.Domain.Warehouses.Location(wh, "A-01-01", "Near shelf", "Ambient", capacity: 500),
            new PerfumexWms.Domain.Warehouses.Location(wh, "C-01-01", "Cage", "Cage", capacity: 500),
            new PerfumexWms.Domain.Warehouses.Location(wh, "F-01-01", "Flammable store", "Flammable", capacity: 500),
        };
        db.AddRange(locations);
        await db.SaveChangesAsync();
        return (db, new PerfumexWms.Infrastructure.Services.PutawayService(db, null!, null!, new SystemCurrentUser()), wh, locations.ToDictionary(l => l.Code, l => l.Id));
    }

    private static async Task<Guid> ItemAsync(TestDbContext db, bool flammable = false, decimal? price = null)
    {
        var item = new PerfumexWms.Domain.MasterData.Item($"PF-{Guid.NewGuid():N}"[..10], "Test", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        item.SetStorageFlags(false, flammable, null);
        item.SetListPrice(price);
        db.Add(item);
        await db.SaveChangesAsync();
        return item.Id;
    }

    [Fact]
    public async Task A_flammable_item_goes_only_to_the_flammable_store_and_an_ordinary_item_never_does()
    {
        var w = await SeedAsync();
        Assert.Equal(w.Loc["F-01-01"], await w.Service.SuggestOptimalDestinationLocationAsync(w.Wh, await ItemAsync(w.Db, flammable: true), 10));
        Assert.NotEqual(w.Loc["F-01-01"], await w.Service.SuggestOptimalDestinationLocationAsync(w.Wh, await ItemAsync(w.Db), 10));
    }

    [Fact]
    public async Task A_high_value_item_prefers_the_cage_and_others_take_the_location_nearest_the_dock()
    {
        var w = await SeedAsync();
        Assert.Equal(w.Loc["C-01-01"], await w.Service.SuggestOptimalDestinationLocationAsync(w.Wh, await ItemAsync(w.Db, price: 1200m), 10));
        Assert.Equal(w.Loc["A-01-01"], await w.Service.SuggestOptimalDestinationLocationAsync(w.Wh, await ItemAsync(w.Db, price: 90m), 10));
    }

    [Fact]
    public async Task No_suitable_location_is_refused_instead_of_any_location()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var wh = Guid.NewGuid();
        db.Add(new PerfumexWms.Domain.Warehouses.Location(wh, "A-01-01", "Shelf", "Ambient", capacity: 500));
        await db.SaveChangesAsync();
        var service = new PerfumexWms.Infrastructure.Services.PutawayService(db, null!, null!, new SystemCurrentUser());
        var oil = await ItemAsync(db, flammable: true);
        var error = await Assert.ThrowsAsync<PerfumexWms.Application.Exceptions.AppException>(() =>
            service.SuggestOptimalDestinationLocationAsync(wh, oil, 10));
        Assert.Equal("no_suitable_location", error.Code);
    }
}
