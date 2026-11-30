using PerfumexWms.Application.Reports;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Platform;

/// <summary>
/// Found in the gate run: queries that filter or sort on computed (unmapped) entity properties fail with a 500 at query
/// compile time, even on an empty database. Each test runs one such query path on an empty in-memory database.
/// </summary>
public class QueryTranslationTests
{
    private static TestDbContext NewDb() => new(TestDb.CreateOptions(), new SystemCurrentUser());

    [Fact]
    public async Task Inventory_report_filters_by_batch_and_status()
    {
        using var db = NewDb();
        var rows = await new ReportingService(db, new SystemCurrentUser())
            .GetInventoryReportAsync(new ReportFilterDto(BatchNumber: "B-22", Status: "Available"));
        Assert.Empty(rows);
    }

    [Fact]
    public async Task Inventory_aging_report_filters_by_batch()
    {
        using var db = NewDb();
        var rows = await new ReportingService(db, new SystemCurrentUser())
            .GetInventoryAgingReportAsync(new ReportFilterDto(BatchNumber: "B-22"));
        Assert.Empty(rows);
    }

    [Fact]
    public async Task Brand_report_sorts_by_name()
    {
        using var db = NewDb();
        var rows = await new ReportingService(db, new SystemCurrentUser()).GetBrandAuthenticityReportAsync(new ReportFilterDto());
        Assert.Empty(rows);
    }

    [Fact]
    public async Task Kpis_count_occupied_locations()
    {
        using var db = NewDb();
        var kpis = await new KpiEngineService(db, new BrdKpiService(db)).CalculateKpisAsync();
        Assert.NotNull(kpis);
        // tasks20 T240: no invented values: with no data every KPI is null, never v1's fixed 99.4%.
        Assert.Null(kpis.InventoryAccuracyRate);
        Assert.Null(kpis.PickingAccuracyRate);
        Assert.Null(kpis.SpaceUtilizationRate);
    }
}
