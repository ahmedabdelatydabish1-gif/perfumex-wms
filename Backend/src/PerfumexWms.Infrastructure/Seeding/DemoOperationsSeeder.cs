using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Domain.Quality;
using PerfumexWms.Domain.Tasks;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

/// <summary>
/// Sample inbound, outbound, quality, task and replenishment records on top of DemoDataSeeder,
/// so the operational screens have something to show. Turned on with Seeding:DemoData (on in Development).
/// All names, numbers and contacts are fictional.
/// </summary>
public sealed class DemoOperationsSeeder(IConfiguration configuration) : IdempotentSeeder
{
    public override int Order => 300;

    private const string WarehouseCode = "WH-MAIN";

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        if (!configuration.GetValue("Seeding:DemoData", false))
        {
            return;
        }

        var warehouse = await context.Warehouses.IgnoreQueryFilters()
            .FirstOrDefaultAsync(w => w.Code == WarehouseCode && !w.IsDeleted, cancellationToken);
        if (warehouse is null)
        {
            return;
        }

        var ct = cancellationToken;
        var warehouseId = warehouse.Id;
        var suppliers = await context.Suppliers.IgnoreQueryFilters().Where(s => !s.IsDeleted).ToDictionaryAsync(s => s.Code, s => s.Id, ct);
        var customers = await context.Customers.IgnoreQueryFilters().Where(c => !c.IsDeleted).ToDictionaryAsync(c => c.Code, c => c.Id, ct);
        var items = await context.Items.IgnoreQueryFilters().Where(i => !i.IsDeleted).ToDictionaryAsync(i => i.Sku, i => i.Id, ct);
        var uoms = await context.Uoms.IgnoreQueryFilters().Where(u => !u.IsDeleted).ToDictionaryAsync(u => u.Code, u => u.Id, ct);
        var locations = await context.Locations.IgnoreQueryFilters()
            .Where(l => l.WarehouseId == warehouseId && !l.IsDeleted)
            .ToDictionaryAsync(l => l.Code, l => l.Id, ct);
        var zones = await context.Zones.IgnoreQueryFilters()
            .Where(z => z.WarehouseId == warehouseId && !z.IsDeleted)
            .ToDictionaryAsync(z => z.Code, z => z.Id, ct);

        var today = DateTime.UtcNow.Date;

        // Advance shipping notices with their lines, then the dock appointments that point at them.
        var asnSpecs = new (string Number, string Supplier, string Po, int Day, string Carrier, string Status, (string Sku, decimal Qty, string Uom)[] Lines)[]
        {
            ("ASN-DEMO-001", "SUP-GULF", "PO-2026-0412", 0, "Aramex", "Arrived",
                new[] { ("PF-ARM-001", 24m, "PCS"), ("PF-LAT-001", 36m, "PCS"), ("PF-RAS-001", 18m, "PCS") }),
            ("ASN-DEMO-002", "SUP-EURO-AROMA", "PO-2026-0418", 2, "DHL Freight", "Submitted",
                new[] { ("OIL-ROSE-001", 2000m, "ML"), ("OIL-OUD-001", 1500m, "ML") }),
            ("ASN-DEMO-003", "SUP-CAIRO-GLASS", "PO-2026-0420", 0, "Bosta", "Arrived",
                new[] { ("PKG-BTL-100", 500m, "PCS"), ("PKG-CAP-MAG", 500m, "PCS"), ("PKG-SPR-15", 500m, "PCS") }),
            ("ASN-DEMO-004", "SUP-NILE", "PO-2026-0399", -3, "Aramex", "Draft",
                new[] { ("PF-HOR-001", 60m, "PCS"), ("PF-EMB-002", 40m, "PCS") }),
            ("ASN-DEMO-005", "SUP-ALCOHOL", "PO-2026-0425", 4, "Local Haulage", "Submitted",
                new[] { ("ALC-PERF-96", 200m, "L") }),
            ("ASN-DEMO-006", "SUP-NILE", "PO-2026-0431", 5, "Aramex", "Expected",
                new[] { ("PF-LUM-001", 40m, "PCS"), ("PF-AJM-002", 30m, "PCS") }),
            ("ASN-DEMO-007", "SUP-CAIRO-GLASS", "PO-2026-0433", 3, "Bosta", "Submitted",
                new[] { ("PKG-BOX-100", 300m, "PCS") }),
            ("ASN-DEMO-008", "SUP-EURO-AROMA", "PO-2026-0436", 7, "DHL Freight", "Draft",
                new[] { ("OIL-OUD-001", 800m, "ML"), ("PF-MNO-001", 50m, "PCS") }),
        };

        foreach (var spec in asnSpecs)
        {
            var asn = new Asn(
                spec.Number,
                suppliers[spec.Supplier],
                spec.Po,
                today.AddDays(spec.Day).AddHours(8),
                warehouseId,
                vehicleInfo: null,
                shippingReference: "AWB-" + spec.Number[^3..],
                carrierName: spec.Carrier,
                notes: "Demo advance notice.");

            foreach (var line in spec.Lines)
            {
                asn.AddLine(items[line.Sku], line.Qty, uoms[line.Uom]);
            }

            if (spec.Status != "Draft")
            {
                asn.TransitionStatus(spec.Status);
            }

            await AddIfMissingAsync(context, x => x.AsnNumber == spec.Number, asn, ct);
        }

        var asnIds = await context.Asns.IgnoreQueryFilters()
            .Where(a => a.WarehouseId == warehouseId && !a.IsDeleted)
            .ToDictionaryAsync(a => a.AsnNumber, a => a.Id, ct);

        var appointments = new (string Number, string? Asn, DateTime Start, string Vehicle, string Driver, string Phone, int Pallets, int Cartons, string Team)[]
        {
            ("APT-DEMO-001", "ASN-DEMO-001", today.AddDays(1).AddHours(9), "Truck 12 (reefer)", "Hassan Mahmoud", "+20 100 555 0177", 4, 20, "Inbound Team A"),
            ("APT-DEMO-002", "ASN-DEMO-002", today.AddDays(2).AddHours(10), "Truck 07 (box)", "Ali Nasser", "+20 111 555 0144", 3, 12, "Inbound Team B"),
            ("APT-DEMO-003", null, today.AddHours(14), "Van 03", "Karim Adel", "+20 122 555 0166", 1, 6, "Inbound Team A"),
            ("APT-DEMO-004", "ASN-DEMO-003", today.AddHours(16), "Truck 21", "Samir Fawzy", "+20 100 555 0199", 5, 30, "Inbound Team B"),
            ("APT-DEMO-005", "ASN-DEMO-006", today.AddDays(5).AddHours(9), "Truck 09 (box)", "Mostafa Reda", "+20 115 555 0112", 3, 14, "Inbound Team A"),
            ("APT-DEMO-006", "ASN-DEMO-007", today.AddDays(3).AddHours(11), "Truck 04 (box)", "Youssef Amin", "+20 120 555 0188", 2, 10, "Inbound Team B"),
        };

        foreach (var a in appointments)
        {
            await AddIfMissingAsync(context, x => x.AppointmentNumber == a.Number,
                new InboundAppointment(
                    a.Number,
                    a.Asn is null ? (Guid?)null : asnIds[a.Asn],
                    warehouseId,
                    locations["R-01-01"],
                    a.Start,
                    a.Start.AddHours(1),
                    a.Vehicle,
                    a.Driver,
                    a.Phone,
                    a.Pallets,
                    a.Cartons,
                    a.Team,
                    "Demo dock appointment."),
                ct);
        }

        // Sales orders: a few confirmed orders, one still in draft.
        var orderSpecs = new (string Number, string Customer, string Priority, string Carrier, bool Confirm, (string Sku, decimal Qty)[] Lines)[]
        {
            ("SO-DEMO-001", "CUST-LOTUS", "High", "Aramex", true,
                new[] { ("PF-ARM-001", 6m), ("PF-LAT-002", 4m) }),
            ("SO-DEMO-002", "CUST-GOLDOUD", "Normal", "DHL", true,
                new[] { ("PF-RAS-001", 10m), ("PF-AJM-002", 8m) }),
            ("SO-DEMO-003", "CUST-NOOR", "Critical", "Aramex", true,
                new[] { ("PF-MNO-001", 12m), ("GS-ARM-TRIO", 5m) }),
            ("SO-DEMO-004", "CUST-JEDDAH", "Low", "Bosta", false,
                new[] { ("PF-LUM-001", 20m) }),
            ("SO-DEMO-005", "CUST-ONLINE", "Normal", "DHL", true,
                new[] { ("COS-BM-250", 30m), ("PF-EMB-001", 4m) }),
            ("SO-DEMO-006", "CUST-NOOR", "Normal", "Aramex", true,
                new[] { ("PF-LAT-001", 10m), ("PF-ARM-001", 6m) }),
            ("SO-DEMO-007", "CUST-LOTUS", "Low", "Bosta", true,
                new[] { ("PF-RAS-001", 8m), ("PF-LUM-001", 5m) }),
            ("SO-DEMO-008", "CUST-ONLINE", "High", "DHL", true,
                new[] { ("COS-BM-250", 20m) }),
        };

        foreach (var o in orderSpecs)
        {
            var order = new SalesOrder(
                o.Number,
                customers[o.Customer],
                warehouseId,
                new DateTimeOffset(today.AddDays(-1).AddHours(9), TimeSpan.Zero),
                requestedDeliveryDate: new DateTimeOffset(today.AddDays(3), TimeSpan.Zero),
                priority: Enum.Parse<SalesOrderPriority>(o.Priority),
                externalReference: "EXT-" + o.Number[^3..],
                carrier: o.Carrier,
                deliveryAddress: "Demo delivery address",
                notes: "Demo sales order.");

            foreach (var line in o.Lines)
            {
                order.AddLine(items[line.Sku], line.Qty, uoms["PCS"]);
            }

            order.RecalculateTotals();
            if (o.Confirm)
            {
                order.Confirm();
            }

            await AddIfMissingAsync(context, x => x.OrderNumber == o.Number, order, ct);
        }

        var orderIds = await context.SalesOrders.IgnoreQueryFilters()
            .Where(s => s.WarehouseId == warehouseId && !s.IsDeleted)
            .ToDictionaryAsync(s => s.OrderNumber, s => s.Id, ct);

        // One planned wave that groups the first three orders.
        var wave = new Wave("WAVE-DEMO-001", warehouseId, PickingMethod.Batch, 1, "Pick Team A", "Demo wave for the first three orders.");
        var sequence = 1;
        foreach (var number in new[] { "SO-DEMO-001", "SO-DEMO-002", "SO-DEMO-003" })
        {
            if (orderIds.TryGetValue(number, out var orderId))
            {
                wave.AddOrder(orderId, sequence++);
            }
        }

        wave.SetTotals(45m, 6);
        await AddIfMissingAsync(context, x => x.WaveNumber == "WAVE-DEMO-001", wave, ct);

        // Non-conformance reports with a corrective action each.
        var ncrs = new (string Number, string Title, string Severity, string Sku, string Supplier, string Root, string Action, string Owner, int DueDays, string Type)[]
        {
            ("NCR-DEMO-001", "Concentration below specification", "Major", "PF-LAT-003", "SUP-OASIS",
                "Dosing error at the supplier blending step", "Re-test retained samples from the batch", "Quality Lead", 7, "Corrective"),
            ("NCR-DEMO-002", "Cap seal damaged on arrival", "Minor", "PKG-CAP-MAG", "SUP-CAP-SPRAY",
                "Transit carton spec is not strong enough", "Request revised carton specification", "Supplier QA", 14, "Corrective"),
            ("NCR-DEMO-003", "Label batch code does not match ASN", "Critical", "PF-RAS-001", "SUP-NILE",
                "Label template was not updated for the new batch format", "Update label template and re-verify the next run", "Packing Supervisor", 3, "Preventive"),
        };

        foreach (var n in ncrs)
        {
            var ncr = new NonConformanceReport(
                n.Number, n.Title, n.Severity, null, null,
                items[n.Sku], suppliers[n.Supplier], n.Root, "Demo non-conformance report.");
            ncr.AddAction(n.Action, n.Owner, today.AddDays(n.DueDays), n.Type);
            await AddIfMissingAsync(context, x => x.NcrNumber == n.Number, ncr, ct);
        }

        // Warehouse tasks across receiving, putaway, picking, replenishment, counting, QC and packing.
        var tasks = new (string Number, TaskType Type, TaskPriority Priority, string? Zone, string? From, string? To, string? Sku, decimal Qty, string? Uom, string? DocType)[]
        {
            ("TSK-DEMO-001", TaskType.Putaway, TaskPriority.High, "Z-RCV", "R-01-01", "A-01-03", "PF-ARM-001", 24m, "PCS", "ASN"),
            ("TSK-DEMO-002", TaskType.Putaway, TaskPriority.Normal, "Z-TMP", "R-01-01", "T-01-01", "OIL-ROSE-001", 500m, "ML", "ASN"),
            ("TSK-DEMO-003", TaskType.Picking, TaskPriority.High, "Z-AMB", "A-01-02", "D-01-01", "PF-LAT-001", 6m, "PCS", "SalesOrder"),
            ("TSK-DEMO-004", TaskType.Replenishment, TaskPriority.Normal, "Z-AMB", "A-01-05", "A-01-01", "PF-EMB-001", 12m, "PCS", null),
            ("TSK-DEMO-005", TaskType.CycleCount, TaskPriority.Low, "Z-AMB", null, "A-01-04", "PF-HOR-001", 0m, null, null),
            ("TSK-DEMO-006", TaskType.QC, TaskPriority.High, "Z-QRN", "R-01-01", null, "PKG-BTL-050", 50m, "PCS", "ASN"),
            ("TSK-DEMO-007", TaskType.Transfer, TaskPriority.Low, null, "A-01-06", "P-01-01", "PKG-BOX-100", 40m, "PCS", null),
            ("TSK-DEMO-008", TaskType.Packing, TaskPriority.Normal, "Z-DSP", "D-01-01", null, "COS-BM-250", 30m, "PCS", "SalesOrder"),
        };

        foreach (var t in tasks)
        {
            var task = new WarehouseTask(
                t.Number,
                warehouseId,
                t.Type,
                t.Priority,
                t.Zone is null ? (Guid?)null : zones[t.Zone],
                t.From is null ? (Guid?)null : locations[t.From],
                t.To is null ? (Guid?)null : locations[t.To],
                t.Sku is null ? (Guid?)null : items[t.Sku],
                t.Qty,
                t.Uom is null ? (Guid?)null : uoms[t.Uom],
                t.DocType,
                null);
            await AddIfMissingAsync(context, x => x.TaskNumber == t.Number, task, ct);

            if (t.Type == TaskType.Putaway && t.From != null && t.To != null && t.Sku != null)
            {
                var existingTask = await context.WarehouseTasks.IgnoreQueryFilters().FirstOrDefaultAsync(x => x.TaskNumber == t.Number, ct) ?? task;
                var srcLocId = locations[t.From];
                var destLocId = locations[t.To];
                var itemId = items[t.Sku];
                var putaway = new PutawayTask(existingTask.Id, srcLocId, destLocId, itemId, t.Qty);
                await AddIfMissingAsync(context, x => x.WarehouseTaskId == existingTask.Id, putaway, ct);
            }
        }

        var queues = new (string Name, TaskType Type, string? Zone, int Weight)[]
        {
            ("Inbound Putaway Queue", TaskType.Putaway, "Z-AMB", 80),
            ("Picking Wave Queue", TaskType.Picking, null, 90),
            ("Packing Station Queue", TaskType.Packing, "Z-DSP", 70),
        };

        foreach (var q in queues)
        {
            await AddIfMissingAsync(context, x => x.WarehouseId == warehouseId && x.Name == q.Name,
                new TaskQueue(warehouseId, q.Type, q.Name, q.Zone is null ? (Guid?)null : zones[q.Zone], q.Weight),
                ct);
        }

        // Min/max replenishment rules for the main pick faces.
        var rules = new (string Dest, string Sku, decimal Min, decimal Max, decimal Replen, string Notes)[]
        {
            ("A-01-01", "PF-ARM-001", 20m, 120m, 60m, "Front aisle pick face"),
            ("A-01-02", "PF-LAT-001", 15m, 100m, 50m, "Front aisle pick face"),
            ("P-01-01", "PKG-BTL-100", 100m, 600m, 300m, "Bottle stock for packing"),
            ("T-01-01", "OIL-ROSE-001", 500m, 3000m, 1500m, "Rose absolute for decanting"),
        };

        foreach (var r in rules)
        {
            var locationId = locations[r.Dest];
            var itemId = items[r.Sku];
            await AddIfMissingAsync(context,
                x => x.DestinationLocationId == locationId && x.ItemId == itemId,
                new ReplenishmentRule(warehouseId, locationId, itemId, "MinMax", r.Min, r.Max, r.Replen,
                    null, null, null, 1, true, r.Notes),
                ct);
        }
    }
}
