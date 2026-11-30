using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Insights;
using PerfumexWms.Domain.Ai;
using PerfumexWms.Domain.Integration;
using PerfumexWms.Domain.Tasks;
using PerfumexWms.Infrastructure.Persistence;
using TaskStatus = PerfumexWms.Domain.Tasks.TaskStatus;

namespace PerfumexWms.Infrastructure.Services;

public sealed class InsightsService(AppDbContext db, ICurrentUser user) : IInsightsService
{
    // ---- T193 supplier risk ----
    public async Task<IReadOnlyList<SupplierRiskDto>> SupplierRiskAsync(int days, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow.AddDays(-Math.Clamp(days, 30, 730));
        var asns = await db.Asns.AsNoTracking().Where(a => a.ArrivedAt != null && a.ArrivedAt >= since)
            .Select(a => new { a.SupplierId, Late = a.ArrivedAt!.Value.Date > a.ExpectedArrivalDate.Date }).ToListAsync(ct);
        var grnLines = await (from l in db.GrnLines join g in db.Grns on l.GrnId equals g.Id
                              where g.SupplierId != null && g.ReceivedAt >= since
                              select new { SupplierId = g.SupplierId!.Value, l.ExpectedQuantity, l.ReceivedQuantity }).ToListAsync(ct);
        var qc = await (from i in db.QcInspections join g in db.Grns on i.GrnId equals g.Id
                        where g.SupplierId != null && g.ReceivedAt >= since && i.Outcome != "Pending"
                        select new { SupplierId = g.SupplierId!.Value, i.TotalReceivedQuantity, i.RejectedQuantity }).ToListAsync(ct);
        var ids = asns.Select(a => a.SupplierId).Concat(grnLines.Select(g => g.SupplierId)).Distinct().ToList();
        var names = await db.Suppliers.AsNoTracking().Where(s => ids.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.NameEn, ct);
        return ids.Select(id =>
        {
            var a = asns.Where(x => x.SupplierId == id).ToList();
            var g = grnLines.Where(x => x.SupplierId == id && x.ExpectedQuantity > 0).ToList();
            var q = qc.Where(x => x.SupplierId == id).ToList();
            var late = a.Count > 0 ? (decimal)a.Count(x => x.Late) / a.Count : 0;
            var shortRate = g.Count > 0 ? (decimal)g.Count(x => x.ReceivedQuantity < x.ExpectedQuantity) / g.Count : 0;
            var received = q.Sum(x => x.TotalReceivedQuantity);
            var reject = received > 0 ? q.Sum(x => x.RejectedQuantity) / received : 0;
            // Weights are a stated convention (late 40%, short lines 30%, QC rejects 30%), not a learned model.
            var score = Math.Round((late * 0.4m + shortRate * 0.3m + reject * 0.3m) * 100, 1);
            return new SupplierRiskDto(id, names.GetValueOrDefault(id, "?"), a.Count, Math.Round(late * 100, 1), Math.Round(shortRate * 100, 1),
                Math.Round(reject * 100, 1), score, score >= 30 ? "High" : score >= 10 ? "Medium" : "Low",
                "Score = 40% late arrivals + 30% short GRN lines + 30% QC rejected quantity, over the period.");
        }).OrderByDescending(r => r.Score).ToList();
    }

    // ---- T194 movement heat map ----
    public async Task<IReadOnlyList<MovementHeatDto>> MovementHeatAsync(Guid warehouseId, int days, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow.AddDays(-Math.Clamp(days, 1, 365));
        var rows = await db.StockLedgers.AsNoTracking().Where(l => l.WarehouseId == warehouseId && l.Timestamp >= since)
            .GroupBy(l => l.LocationId).Select(g => new { LocationId = g.Key, Movements = g.Count(), Quantity = g.Sum(x => Math.Abs(x.QuantityDelta)) })
            .ToListAsync(ct);
        var codes = await db.Locations.AsNoTracking().Where(l => l.WarehouseId == warehouseId).ToDictionaryAsync(l => l.Id, l => l.Code, ct);
        return rows.Select(r => new MovementHeatDto(r.LocationId, codes.GetValueOrDefault(r.LocationId, "?"), r.Movements, r.Quantity))
            .OrderByDescending(r => r.Movements).ToList();
    }

    // ---- T195 min levels tuned to demand ----
    public async Task<IReadOnlyList<MinLevelProposalDto>> MinLevelProposalsAsync(Guid warehouseId, int days, CancellationToken ct = default)
    {
        days = Math.Clamp(days, 14, 365);
        var since = DateTime.UtcNow.AddDays(-days);
        var demand = await db.StockLedgers.AsNoTracking()
            .Where(l => l.WarehouseId == warehouseId && l.Timestamp >= since && l.QuantityDelta < 0 && l.TransactionType == "Issue")
            .GroupBy(l => l.ItemId).Select(g => new { ItemId = g.Key, Qty = -g.Sum(x => x.QuantityDelta), Daily = g.GroupBy(x => x.Timestamp.Date).Count() })
            .ToListAsync(ct);
        var itemIds = demand.Select(d => d.ItemId).ToList();
        var items = await db.Items.AsNoTracking().Where(i => itemIds.Contains(i.Id)).ToDictionaryAsync(i => i.Id, ct);
        var lead = await db.SupplierItems.AsNoTracking().Where(s => itemIds.Contains(s.ItemId))
            .GroupBy(s => s.ItemId).Select(g => new { ItemId = g.Key, Days = g.Min(x => x.LeadTimeDays) }).ToDictionaryAsync(x => x.ItemId, x => x.Days, ct);
        return demand.Where(d => items.ContainsKey(d.ItemId)).Select(d =>
        {
            var avg = Math.Round(d.Qty / days, 2);
            var leadDays = lead.GetValueOrDefault(d.ItemId, 7);
            var safety = Math.Ceiling(avg * Math.Max(3, leadDays / 2m));
            var proposed = Math.Ceiling(avg * leadDays + safety);
            var it = items[d.ItemId];
            return new MinLevelProposalDto(d.ItemId, it.Sku, it.MinStock, proposed, avg, leadDays, safety,
                $"Average daily issue over {days} days x lead time ({(lead.ContainsKey(d.ItemId) ? "supplier" : "default 7 days")}) + safety of half the lead time (at least 3 days). Review monthly; a person applies it.");
        }).Where(p => p.CurrentMin != p.ProposedMin).OrderByDescending(p => p.AvgDailyDemand).ToList();
    }

    // ---- T196 transfers between warehouses ----
    public async Task<IReadOnlyList<TransferSuggestionDto>> TransferSuggestionsAsync(CancellationToken ct = default)
    {
        var stock = await db.StockBalances.AsNoTracking().Where(b => b.StockStatus.IsAvailable)
            .GroupBy(b => new { b.ItemId, b.WarehouseId }).Select(g => new { g.Key.ItemId, g.Key.WarehouseId, Free = g.Sum(x => x.Quantity - x.AllocatedQuantity) })
            .ToListAsync(ct);
        var itemIds = stock.Select(s => s.ItemId).Distinct().ToList();
        var items = await db.Items.AsNoTracking().Where(i => itemIds.Contains(i.Id) && i.ReorderPoint != null).ToDictionaryAsync(i => i.Id, ct);
        var warehouses = await db.Warehouses.AsNoTracking().ToDictionaryAsync(w => w.Id, w => w.Name, ct);
        var result = new List<TransferSuggestionDto>();
        foreach (var item in items.Values)
        {
            var rp = item.ReorderPoint!.Value;
            var max = item.MaxStock ?? rp * 2;
            var rows = stock.Where(s => s.ItemId == item.Id).ToList();
            foreach (var shortRow in rows.Where(r => r.Free < rp))
            {
                var need = rp - shortRow.Free;
                var donor = rows.Where(r => r.WarehouseId != shortRow.WarehouseId && r.Free - need >= rp).OrderByDescending(r => r.Free).FirstOrDefault();
                if (donor == null) continue;
                var qty = Math.Min(need + (max - rp) / 2, donor.Free - rp);
                result.Add(new TransferSuggestionDto(item.Id, item.Sku, donor.WarehouseId, warehouses.GetValueOrDefault(donor.WarehouseId, "?"),
                    shortRow.WarehouseId, warehouses.GetValueOrDefault(shortRow.WarehouseId, "?"), Math.Floor(qty),
                    $"Free {shortRow.Free} is under the reorder point {rp}; the source keeps at least its reorder point."));
            }
        }
        return result;
    }

    // ---- T197 temperature and humidity (Simulated) ----
    public async Task<IReadOnlyList<SensorReadingDto>> SimulateReadingsAsync(Guid warehouseId, CancellationToken ct = default)
    {
        if (!await db.Warehouses.AnyAsync(w => w.Id == warehouseId, ct)) throw new NotFoundException("Warehouse", warehouseId);
        var zones = await db.Zones.AsNoTracking().Where(z => z.WarehouseId == warehouseId).Select(z => z.Id).ToListAsync(ct);
        var now = DateTime.UtcNow;
        // Simulated sensor: a daily curve for a UAE warehouse (cooler at night, warmer in the afternoon) plus a fixed per-zone offset.
        var hour = now.Hour + 4; // UAE time
        var baseTemp = 24m + 4m * (decimal)Math.Sin((hour - 9) / 24.0 * 2 * Math.PI);
        var list = new List<SensorReading>();
        foreach (var (zoneId, i) in (zones.Count == 0 ? [Guid.Empty] : zones).Select((z, i) => (z, i)))
        {
            list.Add(new SensorReading { WarehouseId = warehouseId, ZoneId = zoneId == Guid.Empty ? null : zoneId, SensorType = "Temperature", Value = Math.Round(baseTemp + i % 3, 1), Unit = "C", RecordedAt = now });
            list.Add(new SensorReading { WarehouseId = warehouseId, ZoneId = zoneId == Guid.Empty ? null : zoneId, SensorType = "Humidity", Value = Math.Round(45m + i % 4 * 2, 1), Unit = "%", RecordedAt = now });
        }
        db.SensorReadings.AddRange(list);
        await db.SaveChangesAsync(ct);
        return list.Select(r => new SensorReadingDto(r.Id, r.WarehouseId, r.ZoneId, r.SensorType, r.Value, r.Unit, r.RecordedAt, "Simulated")).ToList();
    }

    public async Task<IReadOnlyList<SensorReadingDto>> ReadingsAsync(Guid warehouseId, int hours, CancellationToken ct = default)
    {
        var since = DateTime.UtcNow.AddHours(-Math.Clamp(hours, 1, 24 * 31));
        return await db.SensorReadings.AsNoTracking().Where(r => r.WarehouseId == warehouseId && r.RecordedAt >= since).OrderByDescending(r => r.RecordedAt).Take(1000)
            .Select(r => new SensorReadingDto(r.Id, r.WarehouseId, r.ZoneId, r.SensorType, r.Value, r.Unit, r.RecordedAt, "Simulated")).ToListAsync(ct);
    }

    // ---- T198 silent loss ----
    public async Task<ScanResultDto> SilentLossScanAsync(Guid warehouseId, CancellationToken ct = default)
    {
        var cards = new List<Guid>();
        var notes = new List<string>();
        var since = DateTime.UtcNow.AddDays(-90);
        // Repeated count gaps: the same item and location with a difference in two or more counts.
        var gaps = await db.CycleCountLines.AsNoTracking()
            .Where(l => l.CountedQuantity != null && l.CountedQuantity != l.SystemQuantity && db.Locations.Any(x => x.Id == l.LocationId && x.WarehouseId == warehouseId))
            .GroupBy(l => new { l.ItemId, l.LocationId }).Where(g => g.Count() >= 2)
            .Select(g => new { g.Key.ItemId, g.Key.LocationId, Times = g.Count(), Net = g.Sum(x => x.CountedQuantity!.Value - x.SystemQuantity) }).ToListAsync(ct);
        foreach (var g in gaps)
        {
            var sku = await db.Items.Where(i => i.Id == g.ItemId).Select(i => i.Sku).FirstAsync(ct);
            var loc = await db.Locations.Where(l => l.Id == g.LocationId).Select(l => l.Code).FirstAsync(ct);
            cards.Add(await CardAsync(warehouseId, $"silent-loss:count:{g.ItemId}:{g.LocationId}", "count.request",
                new("فروقات جرد متكررة", "Repeated count differences"),
                new($"{sku} في {loc}: فرق في {g.Times} عمليات جرد، الصافي {g.Net}.", $"{sku} at {loc}: a difference in {g.Times} counts, net {g.Net}."),
                new("قد يكون فقداً صامتاً. اقتراح: جرد جديد بشخص آخر.", "It may be a silent loss. Suggested: a new count by another person."),
                new { itemId = g.ItemId, locationId = g.LocationId }, new object[] { new { label = "counts with a difference", value = g.Times }, new { label = "net difference", value = g.Net } }, ct));
        }
        // Raw issued to production with nothing received back for the same production order in 14 days.
        var issues = await db.ProductionIssues.AsNoTracking().Include(i => i.Lines)
            .Where(i => i.WarehouseId == warehouseId && i.Status == "Issued" && i.IssuedAt != null && i.IssuedAt >= since && i.IssuedAt <= DateTime.UtcNow.AddDays(-14))
            .ToListAsync(ct);
        foreach (var issue in issues)
        {
            var hasOutput = await db.ProductionReceipts.AnyAsync(r => r.ProductionOrderRef == issue.ProductionOrderRef, ct);
            if (hasOutput) continue;
            var issued = issue.Lines.Sum(l => l.IssuedQuantity);
            cards.Add(await CardAsync(warehouseId, $"silent-loss:production:{issue.Id}", "count.request",
                new("مواد صُرفت بلا إنتاج", "Raw issued with no output"),
                new($"أمر الإنتاج {issue.ProductionOrderRef}: صُرف {issued} ولا يوجد استلام منتج بعد 14 يوماً.", $"Production order {issue.ProductionOrderRef}: {issued} issued and no finished receipt after 14 days."),
                new("قد يكون فقداً أو تسجيلاً ناقصاً. يراجعه شخص.", "It may be a loss or a missing record. A person reviews it."),
                new { productionOrderRef = issue.ProductionOrderRef }, new object[] { new { label = "issued", value = issued } }, ct));
        }
        notes.Add("Raw vs output by recipe is not checked: no bill of materials is held, only issued vs any receipt.");
        await db.SaveChangesAsync(ct);
        return new ScanResultDto("silent-loss", cards.Count, cards, notes);
    }

    // ---- T199 slow stock and offer draft ----
    public async Task<ScanResultDto> SlowStockScanAsync(Guid warehouseId, int days, CancellationToken ct = default)
    {
        days = Math.Clamp(days, 30, 365);
        var since = DateTime.UtcNow.AddDays(-days);
        var stocked = await db.StockBalances.AsNoTracking().Where(b => b.WarehouseId == warehouseId && b.Quantity > 0 && b.StockStatus.IsAvailable)
            .GroupBy(b => b.ItemId).Select(g => new { ItemId = g.Key, Qty = g.Sum(x => x.Quantity - x.AllocatedQuantity) }).ToListAsync(ct);
        var moved = await db.StockLedgers.AsNoTracking().Where(l => l.WarehouseId == warehouseId && l.Timestamp >= since && l.QuantityDelta < 0)
            .Select(l => l.ItemId).Distinct().ToListAsync(ct);
        var cards = new List<Guid>();
        foreach (var s in stocked.Where(s => !moved.Contains(s.ItemId) && s.Qty > 0))
        {
            var item = await db.Items.AsNoTracking().FirstAsync(i => i.Id == s.ItemId, ct);
            // The right customer: the one who bought this item most in the past (order history), never a guess.
            var buyer = await (from l in db.SalesOrderLines join o in db.SalesOrders on l.SalesOrderId equals o.Id
                               where l.ItemId == s.ItemId
                               group l by o.CustomerId into g
                               orderby g.Sum(x => x.OrderedQuantity) descending
                               select new { CustomerId = g.Key, Qty = g.Sum(x => x.OrderedQuantity) }).FirstOrDefaultAsync(ct);
            var customer = buyer == null ? null : await db.Customers.AsNoTracking().Where(c => c.Id == buyer.CustomerId).Select(c => c.NameEn).FirstAsync(ct);
            cards.Add(await CardAsync(warehouseId, $"slow-stock:{s.ItemId}", "offer.draft",
                new("مخزون راكد", "Slow-moving stock"),
                new($"{item.Sku}: {s.Qty} بلا حركة منذ {days} يوماً.", $"{item.Sku}: {s.Qty} with no movement in {days} days."),
                customer == null
                    ? new("لا يوجد عميل اشترى هذا الصنف من قبل؛ لا اقتراح عميل.", "No customer bought this item before; no customer is suggested.")
                    : new($"اقتراح: مسودة عرض لـ {customer} (أكثر من اشترى الصنف: {buyer!.Qty}). السعر والخصم يقررهما شخص.", $"Suggested: an offer draft to {customer} (bought most of it: {buyer!.Qty}). A person sets price and discount."),
                new { itemId = s.ItemId, customerId = buyer?.CustomerId, quantity = s.Qty },
                new object[] { new { label = "free quantity", value = s.Qty }, new { label = "days without movement", value = days } }, ct));
        }
        await db.SaveChangesAsync(ct);
        return new ScanResultDto("slow-stock", cards.Count, cards, ["No forecast model: slow = no outgoing movement in the period."]);
    }

    // ---- T200 heat-adjusted expiry (Simulated, illustrative) ----
    public async Task<IReadOnlyList<HeatExpiryDto>> HeatAdjustedExpiryAsync(Guid warehouseId, CancellationToken ct = default)
    {
        var temps = await db.SensorReadings.AsNoTracking().Where(r => r.WarehouseId == warehouseId && r.SensorType == "Temperature" && r.RecordedAt >= DateTime.UtcNow.AddDays(-30))
            .Select(r => r.Value).ToListAsync(ct);
        if (temps.Count == 0) return [];
        var avg = Math.Round(temps.Average(), 1);
        var batches = await db.StockBalances.AsNoTracking().Where(b => b.WarehouseId == warehouseId && b.Quantity > 0 && b.Batch != null && b.Batch.ExpiryDate != null)
            .Select(b => new { b.Batch!.Id, b.Batch.Number, b.Item.Sku, Expiry = b.Batch.ExpiryDate!.Value }).Distinct().ToListAsync(ct);
        // Illustrative rule only: every degree of average above 25 C takes 2% off the remaining shelf life. Not a validated model.
        var factor = Math.Max(0, avg - 25m) * 0.02m;
        return batches.Select(b =>
        {
            var remaining = (b.Expiry - DateTime.UtcNow).TotalDays;
            var adjusted = b.Expiry.AddDays(-(double)factor * Math.Max(0, remaining));
            return new HeatExpiryDto(b.Id, b.Number, b.Sku, b.Expiry, adjusted, avg, "Simulated (illustrative)");
        }).OrderBy(b => b.AdjustedExpiry).ToList();
    }

    // ---- T202 demand and labor baseline ----
    public async Task<ForecastDto> ForecastAsync(Guid warehouseId, int weeks, CancellationToken ct = default)
    {
        weeks = Math.Clamp(weeks, 2, 26);
        var since = DateTime.UtcNow.Date.AddDays(-7 * weeks);
        var issues = await db.StockLedgers.AsNoTracking().Where(l => l.WarehouseId == warehouseId && l.Timestamp >= since && l.QuantityDelta < 0 && l.TransactionType == "Issue")
            .Select(l => new { l.Timestamp, l.QuantityDelta }).ToListAsync(ct);
        var picks = await db.WarehouseTasks.AsNoTracking().Where(t => t.WarehouseId == warehouseId && t.Type == TaskType.Picking && t.Status == TaskStatus.Completed
                && t.StartedAt != null && t.CompletedAt != null && t.CompletedAt >= since)
            .Select(t => new { t.StartedAt, t.CompletedAt }).ToListAsync(ct);
        var hours = picks.Sum(p => (p.CompletedAt!.Value - p.StartedAt!.Value).TotalHours);
        decimal? perHour = hours > 0 ? Math.Round((decimal)(picks.Count / hours), 1) : null;
        var days = Enum.GetValues<DayOfWeek>().Select(d =>
        {
            var rows = issues.Where(i => i.Timestamp.DayOfWeek == d).ToList();
            var lines = Math.Round((decimal)rows.Count / weeks, 1);
            var units = Math.Round(-rows.Sum(r => r.QuantityDelta) / weeks, 1);
            return new ForecastDayDto(d.ToString(), lines, units, perHour is > 0 ? Math.Round(lines / perHour.Value, 1) : 0);
        }).ToList();
        return new ForecastDto(warehouseId, weeks, perHour, days,
            $"Baseline: average per weekday over the last {weeks} weeks of issues; pick hours = lines / measured picks per hour. Not a forecast model.");
    }

    // ---- T210 shipment tracking (Simulated) ----
    public async Task<TrackingDto> TrackShipmentAsync(Guid shipmentId, CancellationToken ct = default)
    {
        var s = await db.Shipments.AsNoTracking().FirstOrDefaultAsync(x => x.Id == shipmentId, ct) ?? throw new NotFoundException("Shipment", shipmentId);
        if (s.ShippedAt == null) return new TrackingDto(s.Id, s.ShipmentNumber, "Simulated", null, []);
        var shipped = s.ShippedAt.Value.UtcDateTime;
        // Simulated carrier milestones at fixed offsets from dispatch (no carrier is connected).
        var steps = new[] { ("PickedUp", 1), ("AtHub", 6), ("OutForDelivery", 20), ("Delivered", 26) }
            .Select(x => new TrackingStepDto(x.Item1, shipped.AddHours(x.Item2), shipped.AddHours(x.Item2) <= DateTime.UtcNow)).ToList();
        return new TrackingDto(s.Id, s.ShipmentNumber, "Simulated", shipped.AddHours(26), steps);
    }

    private async Task<Guid> CardAsync(Guid warehouseId, string dedupeKey, string actionType, AiText title, AiText signal, AiText why, object actionParams,
        object[] facts, CancellationToken ct)
    {
        var existing = await db.AiCards.Where(c => c.DedupeKey == dedupeKey && c.Status == AiCardStatuses.Open).Select(c => (Guid?)c.Id).FirstOrDefaultAsync(ct);
        if (existing is { } id) return id;
        var companyId = await db.Warehouses.Where(w => w.Id == warehouseId).Select(w => w.CompanyId).FirstAsync(ct);
        var level = await db.AiPolicies.Where(p => p.ActionType == actionType).Select(p => p.Level).FirstOrDefaultAsync(ct) ?? AiAuthorityLevels.Confirm;
        var card = new AiCard(companyId, warehouseId, AiCardKinds.Decision, level, title, signal, why, JsonSerializer.Serialize(facts), actionType,
            JsonSerializer.Serialize(actionParams), null, null, null, "Scan", dedupeKey.Split(':')[0], dedupeKey, DateTime.UtcNow.AddDays(7), user.UserId);
        db.AiCards.Add(card);
        return card.Id;
    }
}
