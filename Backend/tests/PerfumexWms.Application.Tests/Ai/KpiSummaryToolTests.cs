using System.Text.Json;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Ai.Tools;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Application.Tests.Ai;

/// <summary>
/// kpi.summary never passes on v1's fixed KPI numbers, and calculates space utilization from the stock itself (v1 counted a
/// location status that no movement sets, so a full warehouse showed 0%; seen live on PerfumexWms_Gate2, 29 Nov).
/// </summary>
public class KpiSummaryToolTests
{
    [Fact]
    public async Task Space_utilization_is_the_share_of_the_warehouses_active_locations_that_hold_stock()
    {
        using var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var warehouse = Guid.NewGuid();
        var full = new Location(warehouse, "A-01-01", "A", "Ambient");
        var empty = new Location(warehouse, "A-01-02", "B", "Ambient");
        var emptied = new Location(warehouse, "A-01-03", "C", "Ambient");
        var inactive = new Location(warehouse, "A-01-04", "D", "Ambient", isActive: false);
        var elsewhere = new Location(Guid.NewGuid(), "B-01-01", "E", "Ambient");
        db.AddRange(full, empty, emptied, inactive, elsewhere);
        db.StockBalances.Add(new StockBalance(warehouse, full.Id, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 120));
        db.StockBalances.Add(new StockBalance(warehouse, emptied.Id, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 0));
        db.StockBalances.Add(new StockBalance(elsewhere.WarehouseId, elsewhere.Id, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), 5));
        await db.SaveChangesAsync();

        var args = new AiToolArguments(JsonSerializer.SerializeToElement(new { warehouseId = warehouse }));
        var json = JsonSerializer.Serialize(await new KpiSummaryTool(db).RunAsync(args, CancellationToken.None));

        Assert.Contains("\"spaceUtilizationRate\":33.3", json); // 1 of the 3 active locations of this warehouse
        Assert.Contains("\"locationsWithStock\":1", json);
        Assert.Contains("\"locations\":3", json);
        foreach (var placeholder in new[] { "99.4", "98.9", "99.7", "97.5", "18.5", "96.8", "94.2", "98.1", "98.7" })
            Assert.DoesNotContain(placeholder, json);
        Assert.Contains("inventoryAccuracyRate", json); // named in notCalculated, without a value
    }
}
