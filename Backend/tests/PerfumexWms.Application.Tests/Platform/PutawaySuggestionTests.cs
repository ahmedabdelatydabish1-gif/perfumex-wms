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
