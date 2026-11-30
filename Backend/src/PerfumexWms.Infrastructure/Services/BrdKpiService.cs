using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Reports;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Domain.Tasks;
using PerfumexWms.Infrastructure.Persistence;
using TaskStatus = PerfumexWms.Domain.Tasks.TaskStatus;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// The ten KPIs of BRD section 6 (tasks20 T151, F69): each has one definition and one source table, and shows its numerator and
/// denominator. A KPI with no data in the period has a null value; nothing is filled in.
/// </summary>
public sealed class BrdKpiService(AppDbContext db) : IBrdKpiService
{
    public const int NearExpiryDays = 90;
    public const int SlowMovingDays = 90;

    public async Task<IReadOnlyList<BrdKpiDto>> GetAsync(Guid? warehouseId, DateTime from, DateTime to, CancellationToken ct = default)
    {
        var list = new List<BrdKpiDto>();

        // 1. Inventory accuracy: counted lines whose count equals the system quantity / counted lines.
        var countLines = await db.CycleCountLines.Where(l => l.CountedQuantity != null && (warehouseId == null || db.Locations.Any(x => x.Id == l.LocationId && x.WarehouseId == warehouseId)))
            .Select(l => new { l.SystemQuantity, l.CountedQuantity, l.ItemId, l.LocationId }).ToListAsync(ct);
        list.Add(Rate("inventory_accuracy", "Counted lines matching the system quantity / counted lines", "CycleCountLines",
            countLines.Count(l => l.CountedQuantity == l.SystemQuantity), countLines.Count));

        // 2. Order accuracy: shipped orders with no customer return for wrong item, quantity or batch / shipped orders.
        var shipments = await db.Shipments.Where(s => s.ShippedAt != null && (warehouseId == null || s.WarehouseId == warehouseId))
            .Select(s => new { s.SalesOrderId, s.ShippedAt }).ToListAsync(ct);
        var shippedInPeriod = shipments.Where(s => s.ShippedAt!.Value.UtcDateTime >= from && s.ShippedAt.Value.UtcDateTime < to).ToList();
        var orderIds = shippedInPeriod.Select(s => s.SalesOrderId).Distinct().ToList();
        var errorReasons = new[] { "WrongItem", "WrongQuantity", "WrongBatch" };
        var ordersWithError = await db.CustomerReturns.Where(r => orderIds.Contains(r.OriginalSalesOrderId)
                && r.Lines.Any(l => errorReasons.Contains(l.ReasonCode)))
            .Select(r => r.OriginalSalesOrderId).Distinct().CountAsync(ct);
        list.Add(Rate("order_accuracy", "Shipped orders without a wrong item, quantity or batch return / shipped orders", "Shipments + CustomerReturns",
            orderIds.Count - ordersWithError, orderIds.Count));

        // 3. Order cycle time: order date to shipment, hours, average.
        var orderDates = await db.SalesOrders.Where(o => orderIds.Contains(o.Id)).Select(o => new { o.Id, o.OrderDate }).ToListAsync(ct);
        var cycles = shippedInPeriod.Join(orderDates, s => s.SalesOrderId, o => o.Id, (s, o) => (s.ShippedAt!.Value - o.OrderDate).TotalHours).ToList();
        list.Add(Avg("order_cycle_hours", "Hours from the sales order date to the shipment leaving, average", "SalesOrders + Shipments", cycles, "h"));

        // 4. Receive-to-sellable time: putaway task created to completed, hours, average.
        var putaways = await db.WarehouseTasks.Where(t => t.Type == TaskType.Putaway && t.Status == TaskStatus.Completed && t.CompletedAt != null
                && t.CompletedAt >= from && t.CompletedAt < to && (warehouseId == null || t.WarehouseId == warehouseId))
            .Select(t => new { t.CreatedAt, t.CompletedAt }).ToListAsync(ct);
        list.Add(Avg("receive_to_sellable_hours", "Hours from the putaway task being created to it being completed, average", "WarehouseTasks (Putaway)",
            putaways.Select(p => (p.CompletedAt!.Value - p.CreatedAt).TotalHours).ToList(), "h"));

        // 5. Damage rate: quantity moved into Damaged in the period / quantity in stock now.
        var ledger = db.StockLedgers.Where(l => l.Timestamp >= from && l.Timestamp < to && (warehouseId == null || l.WarehouseId == warehouseId));
        var damaged = await ledger.Where(l => l.StockStatus.Code == "Damaged" && l.QuantityDelta > 0).SumAsync(l => (decimal?)l.QuantityDelta, ct) ?? 0;
        var balances = db.StockBalances.Where(b => warehouseId == null || b.WarehouseId == warehouseId);
        var onHand = await balances.SumAsync(b => (decimal?)b.Quantity, ct) ?? 0;
        list.Add(Rate("damage_rate", "Quantity moved to Damaged in the period / quantity on hand (quantity, not value: no cost price is held)", "StockLedger + StockBalances",
            damaged, onHand));

        // 6. Near-expiry share: on-hand quantity whose batch expires within 90 days / on-hand quantity.
        var limit = DateTime.UtcNow.AddDays(NearExpiryDays);
        var nearExpiry = await balances.Where(b => b.Batch != null && b.Batch.ExpiryDate != null && b.Batch.ExpiryDate <= limit)
            .SumAsync(b => (decimal?)b.Quantity, ct) ?? 0;
        list.Add(Rate("near_expiry_share", $"On-hand quantity expiring within {NearExpiryDays} days / on-hand quantity", "StockBalances + Batches", nearExpiry, onHand));

        // 7. Slow-moving share: items in stock with no ledger movement in 90 days / items in stock.
        var since = DateTime.UtcNow.AddDays(-SlowMovingDays);
        var stockedItems = await balances.Where(b => b.Quantity > 0).Select(b => b.ItemId).Distinct().ToListAsync(ct);
        var movedItems = await db.StockLedgers.Where(l => l.Timestamp >= since && stockedItems.Contains(l.ItemId)).Select(l => l.ItemId).Distinct().CountAsync(ct);
        list.Add(Rate("slow_moving_share", $"Items in stock with no movement in {SlowMovingDays} days / items in stock", "StockBalances + StockLedger",
            stockedItems.Count - movedItems, stockedItems.Count));

        // 8. Return rate: customer returns opened in the period / shipments in the period.
        var returns = await db.CustomerReturns.CountAsync(r => r.IntakeDate >= from && r.IntakeDate < to && (warehouseId == null || r.WarehouseId == warehouseId), ct);
        list.Add(Rate("return_rate", "Customer returns opened / shipments shipped, same period", "CustomerReturns + Shipments", returns, shippedInPeriod.Count));

        // 9. Picker productivity: completed picking task lines per working hour (started to completed).
        var picks = await db.WarehouseTasks.Where(t => t.Type == TaskType.Picking && t.Status == TaskStatus.Completed && t.StartedAt != null
                && t.CompletedAt >= from && t.CompletedAt < to && (warehouseId == null || t.WarehouseId == warehouseId))
            .Select(t => new { t.StartedAt, t.CompletedAt }).ToListAsync(ct);
        var hours = picks.Sum(p => (p.CompletedAt!.Value - p.StartedAt!.Value).TotalHours);
        list.Add(new BrdKpiDto("picks_per_hour", "Completed picking task lines / hours spent on them", "WarehouseTasks (Picking)",
            hours > 0 ? Math.Round((decimal)(picks.Count / hours), 1) : null, picks.Count, (decimal)Math.Round(hours, 2), "lines/h"));

        // 10. Count variance rate: counted lines with a difference / counted lines (by location and item on the count screens).
        list.Add(Rate("count_variance_rate", "Counted lines with a difference / counted lines", "CycleCountLines",
            countLines.Count(l => l.CountedQuantity != l.SystemQuantity), countLines.Count));

        return list;
    }

    private static BrdKpiDto Rate(string code, string definition, string source, decimal numerator, decimal denominator) =>
        new(code, definition, source, denominator > 0 ? Math.Round(numerator * 100m / denominator, 1) : null, numerator, denominator, "%");

    private static BrdKpiDto Avg(string code, string definition, string source, List<double> values, string unit) =>
        new(code, definition, source, values.Count > 0 ? Math.Round((decimal)values.Average(), 1) : null, values.Count, null, unit);
}
