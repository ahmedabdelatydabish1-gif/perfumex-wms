using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Platform;

/// <summary>tasks20 T139 (F18): the map's fill comes from the stock on each location.</summary>
public sealed class WarehouseMapTests
{
    [Fact]
    public async Task Fill_comes_from_the_stock_and_empty_locations_are_empty()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var wh = Guid.NewGuid();
        var zone = new Zone(wh, "A", "Ambient", "General");
        var half = new Location(wh, "A-01-01", "Half", "Ambient", zoneId: zone.Id, capacity: 200);
        var empty = new Location(wh, "A-01-02", "Empty", "Ambient", zoneId: zone.Id, capacity: 200);
        var noCapacity = new Location(wh, "A-01-03", "No capacity", "Ambient", zoneId: zone.Id);
        db.AddRange(zone, half, empty, noCapacity);
        db.StockBalances.Add(new StockBalance(wh, half.Id, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 100));
        db.StockBalances.Add(new StockBalance(wh, noCapacity.Id, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 5));
        await db.SaveChangesAsync();

        var nodes = (await new WarehouseMapService(db).GetHeatmapAsync(wh)).Single().Locations.ToDictionary(n => n.Code);

        Assert.Equal((50m, 100m), (nodes["A-01-01"].OccupancyPercent, nodes["A-01-01"].UsedCapacity));
        Assert.Equal(0m, nodes["A-01-02"].OccupancyPercent);
        Assert.Equal(100m, nodes["A-01-03"].OccupancyPercent);
        Assert.All(nodes.Values, n => Assert.Equal(0, n.ActiveTasksCount));
    }
}
