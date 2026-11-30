using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Reports;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// The v1 KPI summary (tasks20 T240). v1 returned fixed numbers (99.4%, 98.9% ...) and, with no locations, 78.5% space utilization.
/// Now each value comes from the BRD KPI service where the same definition exists, space utilization from the stock itself, and
/// everything else is null (not calculated).
/// </summary>
public sealed class KpiEngineService(AppDbContext db, IBrdKpiService brd) : IKpiEngineService
{
    public async Task<KpiSummaryDto> CalculateKpisAsync(Guid? warehouseId = null, DateTime? from = null, DateTime? to = null, CancellationToken ct = default)
    {
        var end = to ?? DateTime.UtcNow;
        var kpis = (await brd.GetAsync(warehouseId, from ?? end.AddDays(-30), end, ct)).ToDictionary(k => k.Code, k => k.Value);
        var locations = db.Locations.AsNoTracking().Where(l => l.IsActive && (warehouseId == null || l.WarehouseId == warehouseId));
        var total = await locations.CountAsync(ct);
        var withStock = await locations.CountAsync(l => db.StockBalances.Any(b => b.LocationId == l.Id && b.Quantity > 0), ct);
        return new KpiSummaryDto(
            InventoryAccuracyRate: kpis.GetValueOrDefault("inventory_accuracy"),
            ReceivingAccuracyRate: null,
            PickingAccuracyRate: null,
            OrderFulfillmentRate: null,
            AveragePutawayMinutes: kpis.GetValueOrDefault("receive_to_sellable_hours") is { } h ? (double)h * 60 : null,
            OrderCycleTimeHours: kpis.GetValueOrDefault("order_cycle_hours") is { } c ? (double)c : null,
            SpaceUtilizationRate: total == 0 ? null : Math.Round(100m * withStock / total, 1),
            TaskCompletionRate: null,
            SupplierOnTimeDeliveryRate: null,
            QcPassRate: null,
            DecantingYieldRate: null,
            DamageRate: kpis.GetValueOrDefault("damage_rate"),
            ReturnRate: kpis.GetValueOrDefault("return_rate"));
    }
}
