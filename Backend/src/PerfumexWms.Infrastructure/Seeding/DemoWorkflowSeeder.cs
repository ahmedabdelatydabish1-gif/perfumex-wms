using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

/// <summary>
/// Pushes demo records through the real receiving, allocation, shipping and dispatch services,
/// so the GRNs, stock, allocations, shipments and dispatches link up. Runs after DemoOperationsSeeder.
/// Each step runs in its own DI scope with its own DbContext. A failed step is logged and the rest still run,
/// and it cannot leave pending changes behind for later steps. Turned on with Seeding:DemoData.
/// </summary>
public sealed class DemoWorkflowSeeder(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    ILogger<DemoWorkflowSeeder> logger) : IdempotentSeeder
{
    public override int Order => 310;

    private const string WarehouseCode = "WH-MAIN";

    private static readonly (string Asn, string Po, string Invoice, string DeliveryNote, (string Sku, decimal Qty)[] Lines)[] Receipts =
    {
        ("ASN-DEMO-001", "PO-2026-0412", "SINV-2026-0412", "DN-0412",
            new[] { ("PF-ARM-001", 24m), ("PF-LAT-001", 36m), ("PF-RAS-001", 18m) }),
        ("ASN-DEMO-003", "PO-2026-0420", "SINV-2026-0420", "DN-0420",
            new[] { ("PKG-BTL-100", 500m), ("PKG-CAP-MAG", 500m), ("PKG-SPR-15", 500m) }),
    };

    /// <summary>Orders to allocate from stock on hand, and the ones that also ship. Shipped orders go to carriers in the list.</summary>
    private static readonly string[] OrdersToAllocate = { "SO-DEMO-001", "SO-DEMO-002", "SO-DEMO-003", "SO-DEMO-005", "SO-DEMO-006", "SO-DEMO-007", "SO-DEMO-008" };
    private static readonly string[] OrdersToShip = { "SO-DEMO-002", "SO-DEMO-005" };

    public override async Task SeedAsync(AppDbContext context, CancellationToken cancellationToken)
    {
        if (!configuration.GetValue("Seeding:DemoData", false))
        {
            return;
        }

        // Read-only lookups on the shared context. Nothing is written through it.
        var warehouse = await context.Warehouses.IgnoreQueryFilters().AsNoTracking()
            .FirstOrDefaultAsync(w => w.Code == WarehouseCode && !w.IsDeleted, cancellationToken);
        if (warehouse is null)
        {
            return;
        }

        var ct = cancellationToken;
        var warehouseId = warehouse.Id;
        var today = DateTime.UtcNow.Date;
        var items = await context.Items.IgnoreQueryFilters().AsNoTracking().Where(i => !i.IsDeleted).ToDictionaryAsync(i => i.Sku, i => i.Id, ct);
        var uoms = await context.Uoms.IgnoreQueryFilters().AsNoTracking().Where(u => !u.IsDeleted).ToDictionaryAsync(u => u.Code, u => u.Id, ct);
        var locations = await context.Locations.IgnoreQueryFilters().AsNoTracking()
            .Where(l => l.WarehouseId == warehouseId && !l.IsDeleted)
            .ToDictionaryAsync(l => l.Code, l => l.Id, ct);
        var asnIds = await context.Asns.IgnoreQueryFilters().AsNoTracking()
            .Where(a => a.WarehouseId == warehouseId && !a.IsDeleted)
            .ToDictionaryAsync(a => a.AsnNumber, a => a.Id, ct);
        var orderIds = await context.SalesOrders.IgnoreQueryFilters().AsNoTracking()
            .Where(s => s.WarehouseId == warehouseId && !s.IsDeleted)
            .ToDictionaryAsync(s => s.OrderNumber, s => s.Id, ct);

        // 1. Receive the arrived advance notices at the receiving dock. Each GRN posts stock and completes its ASN.
        foreach (var receipt in Receipts)
        {
            if (!asnIds.TryGetValue(receipt.Asn, out var asnId))
            {
                continue;
            }

            if (await context.Grns.IgnoreQueryFilters().AnyAsync(g => g.PoReference == receipt.Po, ct))
            {
                continue;
            }

            await RunAsync($"receive {receipt.Asn}", async sp =>
            {
                var receiving = sp.GetRequiredService<IReceivingService>();
                var session = await receiving.StartSessionAsync(
                    new StartReceivingSessionRequest(warehouseId, AsnId: asnId, ReceivingLocationId: locations["R-01-01"], Notes: "Demo receiving session."),
                    ct);

                foreach (var line in receipt.Lines)
                {
                    var isPerfume = !line.Sku.StartsWith("PKG", StringComparison.Ordinal);
                    await RunAsync($"receive line {line.Sku}", async lineSp =>
                    {
                        await lineSp.GetRequiredService<IReceivingService>().ReceiveLineByScanAsync(new ReceiveLineScanRequest(
                            ReceivingSessionId: session.Id,
                            ItemId: items[line.Sku],
                            Quantity: line.Qty,
                            UomId: uoms["PCS"],
                            BatchNumber: isPerfume ? $"BT-{today:yyMM}-{line.Sku[^3..]}" : null,
                            ManufacturingDate: isPerfume ? today.AddMonths(-3) : null,
                            ExpiryDate: isPerfume ? today.AddYears(2) : null,
                            DestinationLocationId: locations["R-01-01"]), ct);
                    });
                }

                await receiving.PostGrnAsync(new PostGrnRequest(
                    ReceivingSessionId: session.Id,
                    PoReference: receipt.Po,
                    InvoiceNumber: receipt.Invoice,
                    DeliveryNoteNumber: receipt.DeliveryNote,
                    Notes: "Demo GRN from the advance notice."), ct);
            });
        }

        // 2. Allocate confirmed orders from stock on hand. Each step checks the order's current status itself.
        foreach (var number in OrdersToAllocate)
        {
            if (!orderIds.TryGetValue(number, out var orderId))
            {
                continue;
            }

            await RunAsync($"allocate {number}", sp =>
            {
                var order = sp.GetRequiredService<AppDbContext>().SalesOrders.AsNoTracking().FirstOrDefault(o => o.Id == orderId);
                return order is not null && order.Status == SalesOrderStatus.Confirmed
                    ? sp.GetRequiredService<IAllocationService>().AllocateOrderAsync(new AllocateSalesOrderRequest(orderId, null, AllowPartial: true, Notes: "Demo allocation."), ct)
                    : Task.CompletedTask;
            });
        }

        // 3. Ship the chosen allocated orders, dispatch them and confirm delivery for the first one.
        foreach (var number in OrdersToShip)
        {
            if (!orderIds.TryGetValue(number, out var orderId))
            {
                continue;
            }

            var suffix = number[^3..];
            await RunAsync($"ship {number}", async sp =>
            {
                var db = sp.GetRequiredService<AppDbContext>();
                var order = await db.SalesOrders.IgnoreQueryFilters().AsNoTracking().FirstOrDefaultAsync(o => o.Id == orderId, ct);
                if (order is null || order.Status is not (SalesOrderStatus.Allocated or SalesOrderStatus.PartiallyAllocated))
                {
                    return;
                }

                if (await db.Shipments.IgnoreQueryFilters().AnyAsync(s => s.SalesOrderId == orderId, ct))
                {
                    return;
                }

                var shipping = sp.GetRequiredService<IShipmentDispatchService>();
                var shipment = await shipping.CreateShipmentAsync(new CreateShipmentRequest(
                    SalesOrderId: orderId,
                    WarehouseId: warehouseId,
                    Carrier: order.Carrier,
                    TrackingNumber: "TRK-" + suffix,
                    ShippingMethod: "Standard",
                    DestinationAddress: order.DeliveryAddress ?? "Demo delivery address"), ct);

                await shipping.DispatchShipmentAsync(new CreateDispatchRequest(
                    ShipmentId: shipment.Id,
                    VehicleNumber: "Truck 12",
                    DriverName: "Hassan Mahmoud",
                    DriverPhone: "+20 100 555 0177",
                    SealNumber: "SEAL-" + suffix), ct);

                if (number == OrdersToShip[0])
                {
                    await shipping.RecordDeliveryConfirmationAsync(new RecordDeliveryConfirmationRequest(
                        ShipmentId: shipment.Id,
                        Status: "Delivered",
                        ReceivedBy: "Front desk",
                        DeliveryDate: DateTimeOffset.UtcNow,
                        ProofOfDeliveryNotes: "Signed proof of delivery (demo).",
                        CarrierStatusUpdate: "Delivered"), ct);
                }
            });
        }
    }

    /// <summary>Runs one demo step in its own scope with a fresh DbContext, so a failure cannot poison later steps.</summary>
    private async Task RunAsync(string step, Func<IServiceProvider, Task> action)
    {
        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            scope.ServiceProvider.GetRequiredService<AppDbContext>().AllowSystemScopeBypass = true;
            await action(scope.ServiceProvider);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Demo workflow step failed: {Step}", step);
        }
    }
}
