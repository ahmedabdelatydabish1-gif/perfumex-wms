using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Ai;
using PerfumexWms.Domain.Counting;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Domain.Integration;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Insights;

/// <summary>tasks20 Phase 7 (T193-T202, T210): each insight on real records, with the numbers checked by hand.</summary>
public sealed class InsightsServiceTests
{
    private sealed record World(TestDbContext Db, InsightsService Insights, StockPostingService Posting, Warehouse Wh, Warehouse Wh2,
        Location A, Location B, Item Fast, Item Slow, Uom Pcs, StockStatus Available, Batch FastBatch);

    private static async Task<World> SeedAsync()
    {
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .ConfigureWarnings(x => x.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning))
            .Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var pcs = new Uom("PCS", "Piece");
        var tracking = new TrackingMethod("NORMAL", "Normal");
        var available = new StockStatus(StockStatus.Available, "Available", "متاح", isAvailable: true);
        var wh = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        var wh2 = new Warehouse(wh.CompanyId, wh.BranchId, "WH-2", "Abu Dhabi", "Distribution");
        var a = new Location(wh.Id, "A-01-01", "A", "Ambient");
        var b = new Location(wh.Id, "A-01-02", "B", "Ambient");
        var c = new Location(wh2.Id, "B-01-01", "C", "Ambient");
        var fast = new Item("FAST", "Fast mover", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), pcs.Id, tracking.Id, reorderPoint: 50, maxStock: 200);
        var slow = new Item("SLOW", "Slow mover", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), pcs.Id, tracking.Id);
        var fastBatch = new Batch("FB-1", fast.Id, expiryDate: DateTime.UtcNow.AddDays(100), qcStatus: "Released");
        db.AddRange(pcs, tracking, available, wh, wh2, a, b, c, fast, slow, fastBatch);
        db.StockBalances.Add(new StockBalance(wh.Id, a.Id, fast.Id, available.Id, pcs.Id, 300, batchId: fastBatch.Id));
        db.StockBalances.Add(new StockBalance(wh.Id, b.Id, slow.Id, available.Id, pcs.Id, 40));
        db.StockBalances.Add(new StockBalance(wh2.Id, c.Id, fast.Id, available.Id, pcs.Id, 10));
        await db.SaveChangesAsync();
        var posting = new StockPostingService(db, new SystemCurrentUser(), new UomConversionService(db));
        return new World(db, new InsightsService(db, new SystemCurrentUser()), posting, wh, wh2, a, b, fast, slow, pcs, available, fastBatch);
    }

    private static Task IssueAsync(World w, decimal qty, int n) =>
        w.Posting.PostTransactionAsync(new PostStockRequest($"ISS-{n}", "Issue", DocumentType: "Test", DocumentRef: $"T-{n}", Reason: "test issue", Items:
        [
            new PostStockItemRequest(w.Fast.Id, qty, w.Pcs.Id, BatchId: w.FastBatch.Id, FromWarehouseId: w.Wh.Id, FromLocationId: w.A.Id,
                FromStockStatusId: w.Available.Id, Reason: "test", TransactionType: "Issue"),
        ]));

    [Fact]
    public async Task Movement_heat_counts_ledger_movements_per_location()
    {
        var w = await SeedAsync();
        await IssueAsync(w, 10, 1);
        await IssueAsync(w, 5, 2);
        var heat = await w.Insights.MovementHeatAsync(w.Wh.Id, 30);
        var a = heat.Single(h => h.LocationCode == "A-01-01");
        Assert.Equal(2, a.Movements);
        Assert.Equal(15, a.Quantity);
        Assert.DoesNotContain(heat, h => h.LocationCode == "A-01-02");
    }

    [Fact]
    public async Task Min_level_is_average_daily_issue_times_lead_time_plus_safety()
    {
        var w = await SeedAsync();
        await IssueAsync(w, 90, 1); // 90 over 90 days = 1 a day; no supplier: lead time 7
        var p = Assert.Single(await w.Insights.MinLevelProposalsAsync(w.Wh.Id, 90));
        Assert.Equal("FAST", p.Sku);
        Assert.Equal(1m, p.AvgDailyDemand);
        Assert.Equal(7, p.LeadTimeDays);
        Assert.Equal(4m, p.SafetyStock); // ceil(1 x max(3, 3.5))
        Assert.Equal(11m, p.ProposedMin);
    }

    [Fact]
    public async Task Transfer_is_suggested_from_the_warehouse_with_surplus_to_the_one_under_reorder_point()
    {
        var w = await SeedAsync();
        var s = Assert.Single(await w.Insights.TransferSuggestionsAsync());
        Assert.Equal((w.Wh.Id, w.Wh2.Id), (s.FromWarehouseId, s.ToWarehouseId));
        // need 40 (reorder 50 - free 10) + half the band (200-50)/2 = 115, capped so the source keeps 50 (300-50 = 250)
        Assert.Equal(115m, s.Quantity);
    }

    [Fact]
    public async Task Slow_stock_raises_one_offer_card_for_the_item_without_movement_and_no_customer_guess()
    {
        var w = await SeedAsync();
        await IssueAsync(w, 10, 1);
        var result = await w.Insights.SlowStockScanAsync(w.Wh.Id, 90);
        Assert.Equal(1, result.Findings);
        var card = await w.Db.AiCards.SingleAsync();
        Assert.Equal("offer.draft", card.ActionType);
        Assert.Contains("SLOW", card.SignalEn);
        Assert.Contains("No customer bought", card.WhyEn);
        // Running it again does not make a second card.
        await w.Insights.SlowStockScanAsync(w.Wh.Id, 90);
        Assert.Equal(1, await w.Db.AiCards.CountAsync());
    }

    [Fact]
    public async Task Slow_stock_names_the_customer_who_bought_the_item_most()
    {
        var w = await SeedAsync();
        var small = new Customer("C-1", "Small buyer");
        var big = new Customer("C-2", "Big buyer");
        w.Db.AddRange(small, big);
        var o1 = new SalesOrder("SO-1", small.Id, w.Wh.Id, DateTimeOffset.UtcNow.AddDays(-200));
        o1.AddLine(w.Slow.Id, 2, w.Pcs.Id);
        var o2 = new SalesOrder("SO-2", big.Id, w.Wh.Id, DateTimeOffset.UtcNow.AddDays(-200));
        o2.AddLine(w.Slow.Id, 20, w.Pcs.Id);
        w.Db.AddRange(o1, o2);
        await w.Db.SaveChangesAsync();
        await w.Insights.SlowStockScanAsync(w.Wh.Id, 90);
        var card = await w.Db.AiCards.SingleAsync(c => c.SignalEn.Contains("SLOW"));
        Assert.Contains("Big buyer", card.WhyEn);
    }

    [Fact]
    public async Task Silent_loss_raises_a_count_request_for_repeated_differences_only()
    {
        var w = await SeedAsync();
        w.Db.CycleCountLines.AddRange(
            new CycleCountLine { CycleCountId = Guid.NewGuid(), LocationId = w.A.Id, ItemId = w.Fast.Id, SystemQuantity = 100, CountedQuantity = 97 },
            new CycleCountLine { CycleCountId = Guid.NewGuid(), LocationId = w.A.Id, ItemId = w.Fast.Id, SystemQuantity = 97, CountedQuantity = 95 },
            new CycleCountLine { CycleCountId = Guid.NewGuid(), LocationId = w.B.Id, ItemId = w.Slow.Id, SystemQuantity = 40, CountedQuantity = 39 });
        await w.Db.SaveChangesAsync();
        var result = await w.Insights.SilentLossScanAsync(w.Wh.Id);
        Assert.Equal(1, result.Findings);
        var card = await w.Db.AiCards.SingleAsync();
        Assert.Equal("count.request", card.ActionType);
        Assert.Contains("FAST", card.SignalEn);
        Assert.Contains("-5", card.SignalEn);
    }

    [Fact]
    public async Task Supplier_risk_counts_late_arrivals()
    {
        var w = await SeedAsync();
        var supplier = new Supplier("SUP-1", "Late supplier");
        w.Db.Add(supplier);
        var late = new Asn("ASN-1", supplier.Id, null, DateTime.UtcNow.AddDays(-5), w.Wh.Id);
        late.TransitionStatus("Arrived");
        var onTime = new Asn("ASN-2", supplier.Id, null, DateTime.UtcNow.Date, w.Wh.Id);
        onTime.TransitionStatus("Arrived");
        w.Db.AddRange(late, onTime);
        await w.Db.SaveChangesAsync();
        var r = Assert.Single(await w.Insights.SupplierRiskAsync(180));
        Assert.Equal(2, r.Receipts);
        Assert.Equal(50m, r.LateRate);
        Assert.Equal(20m, r.Score); // 0.5 x 40%
        Assert.Equal("Medium", r.Band);
    }

    [Fact]
    public async Task Simulated_readings_are_labelled_and_feed_the_heat_adjusted_expiry()
    {
        var w = await SeedAsync();
        var readings = await w.Insights.SimulateReadingsAsync(w.Wh.Id);
        Assert.All(readings, r => Assert.Equal("Simulated", r.Mode));
        Assert.Contains(readings, r => r.SensorType == "Temperature");
        Assert.Contains(readings, r => r.SensorType == "Humidity");

        w.Db.SensorReadings.Add(new SensorReading { WarehouseId = w.Wh.Id, SensorType = "Temperature", Value = 35, Unit = "C", RecordedAt = DateTime.UtcNow });
        w.Db.SensorReadings.RemoveRange(w.Db.SensorReadings.Where(r => r.SensorType == "Temperature" && r.Value != 35));
        await w.Db.SaveChangesAsync();
        var h = Assert.Single(await w.Insights.HeatAdjustedExpiryAsync(w.Wh.Id));
        Assert.Equal("Simulated (illustrative)", h.Mode);
        // 35 C is 10 above 25: 20% off the ~100 remaining days
        var cut = (h.ExpiryDate - h.AdjustedExpiry).TotalDays;
        Assert.InRange(cut, 19.5, 20.5);
    }

    [Fact]
    public async Task Heat_adjusted_expiry_is_empty_without_readings()
    {
        var w = await SeedAsync();
        Assert.Empty(await w.Insights.HeatAdjustedExpiryAsync(w.Wh.Id));
    }

    [Fact]
    public async Task Forecast_averages_issues_per_weekday()
    {
        var w = await SeedAsync();
        await IssueAsync(w, 16, 1);
        var f = await w.Insights.ForecastAsync(w.Wh.Id, 8);
        var today = f.Days.Single(d => d.Weekday == DateTime.UtcNow.DayOfWeek.ToString());
        Assert.Equal(2m, today.AvgUnits); // 16 / 8 weeks
        Assert.Null(f.PicksPerHour);      // no completed picking task: no rate is invented
    }

    [Fact]
    public async Task Tracking_is_simulated_and_empty_before_dispatch()
    {
        var w = await SeedAsync();
        var s = new Shipment("SHP-1", Guid.NewGuid(), w.Wh.Id);
        w.Db.Add(s);
        await w.Db.SaveChangesAsync();
        var before = await w.Insights.TrackShipmentAsync(s.Id);
        Assert.Equal("Simulated", before.Mode);
        Assert.Empty(before.Steps);

        s.MarkShipped();
        await w.Db.SaveChangesAsync();
        var after = await w.Insights.TrackShipmentAsync(s.Id);
        Assert.Equal(4, after.Steps.Count);
        Assert.False(after.Steps.Last().Reached);
        Assert.NotNull(after.Eta);
    }

    [Fact]
    public async Task WhatsApp_is_simulated_and_email_without_configuration_sends_nothing()
    {
        var w = await SeedAsync();
        var channels = new MessageChannelService(w.Db, new ConfigurationBuilder().Build(), NullLogger<MessageChannelService>.Instance);
        var wa = await channels.SendWhatsAppAsync(Guid.NewGuid(), "hello");
        Assert.Equal(("Simulated", false), (wa.Mode, wa.Sent));
        Assert.True(await w.Db.IntegrationMessages.AnyAsync(m => m.MessageType == "Simulated.WhatsApp"));
        var mail = await channels.SendEmailAsync(Guid.NewGuid(), "s", "b");
        Assert.False(mail.Sent);
    }
}
