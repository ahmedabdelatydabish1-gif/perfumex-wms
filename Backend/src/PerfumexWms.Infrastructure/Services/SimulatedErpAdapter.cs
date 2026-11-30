using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Integration;
using PerfumexWms.Domain.Integration;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// Simulated ERP (tasks20 T153). The payloads are real WMS data; the "ERP side" is only the integration message log. Inbound orders
/// stay Pending for a person to review and turn into drafts.
/// </summary>
public sealed class SimulatedErpAdapter(AppDbContext db) : IErpAdapter
{
    public string Mode => "Simulated";

    public async Task<ErpExchangeDto> ExportGoodsReceiptAsync(Guid grnId, CancellationToken ct = default)
    {
        var grn = await db.Grns.AsNoTracking().FirstOrDefaultAsync(g => g.Id == grnId, ct) ?? throw new NotFoundException("Grn", grnId);
        if (grn.PostingStatus != "Posted")
            throw new AppException("grn_not_posted", "Only a posted goods receipt goes to the ERP.", 409);
        var lines = await db.GrnLines.AsNoTracking().Where(l => l.GrnId == grnId)
            .Select(l => new { sku = l.Item!.Sku, expected = l.ExpectedQuantity, received = l.ReceivedQuantity, batch = l.BatchNumber })
            .ToListAsync(ct);
        return await LogAsync("GoodsReceipt", grn.GrnNumber,
            new { grn = grn.GrnNumber, poReference = grn.PoReference, receivedAt = grn.ReceivedAt, lines }, ct);
    }

    public async Task<ErpExchangeDto> ExportShipmentConfirmationAsync(Guid shipmentId, CancellationToken ct = default)
    {
        var s = await db.Shipments.AsNoTracking().Include(x => x.SalesOrder).FirstOrDefaultAsync(x => x.Id == shipmentId, ct)
            ?? throw new NotFoundException("Shipment", shipmentId);
        if (s.ShippedAt == null)
            throw new AppException("shipment_not_shipped", "Only a shipped shipment is confirmed to the ERP.", 409);
        return await LogAsync("ShipmentConfirmation", s.ShipmentNumber, new
        {
            shipment = s.ShipmentNumber, salesOrder = s.SalesOrder?.OrderNumber, externalReference = s.SalesOrder?.ExternalReference,
            shippedAt = s.ShippedAt, carrier = s.Carrier, tracking = s.TrackingNumber, packages = s.TotalPackages,
        }, ct);
    }

    public async Task<ErpExchangeDto> ExportStockLevelsAsync(Guid warehouseId, CancellationToken ct = default)
    {
        var levels = await db.StockBalances.AsNoTracking().Where(b => b.WarehouseId == warehouseId)
            .GroupBy(b => new { b.Item.Sku, Status = b.StockStatus.Code })
            .Select(g => new { sku = g.Key.Sku, status = g.Key.Status, quantity = g.Sum(b => b.Quantity), allocated = g.Sum(b => b.AllocatedQuantity) })
            .ToListAsync(ct);
        return await LogAsync("StockLevel", $"STOCK-{DateTime.UtcNow:yyyyMMddHHmm}", new { warehouseId, asOf = DateTime.UtcNow, levels }, ct);
    }

    public async Task<ErpExchangeDto> ImportOrderAsync(ErpImportOrderRequest request, CancellationToken ct = default)
    {
        if (request.OrderType is not ("SalesOrder" or "PurchaseOrder"))
            throw new AppException("erp_order_type", "The order type is SalesOrder or PurchaseOrder.", 400);
        if (string.IsNullOrWhiteSpace(request.ExternalReference) || string.IsNullOrWhiteSpace(request.Payload))
            throw new AppException("erp_order_empty", "The reference and the payload are required.", 400);
        var msg = new IntegrationMessage
        {
            Direction = MessageDirection.Inbound,
            MessageType = "Erp." + request.OrderType,
            Payload = request.Payload,
            Status = MessageStatus.Pending, // a person turns it into a draft; nothing is created automatically
        };
        db.IntegrationMessages.Add(msg);
        await db.SaveChangesAsync(ct);
        return new ErpExchangeDto(msg.Id, Mode, "Inbound", request.OrderType, request.ExternalReference.Trim(), msg.Payload, msg.Status.ToString());
    }

    private async Task<ErpExchangeDto> LogAsync(string documentType, string reference, object body, CancellationToken ct)
    {
        var payload = JsonSerializer.Serialize(body);
        var msg = new IntegrationMessage
        {
            Direction = MessageDirection.Outbound,
            MessageType = "Erp." + documentType,
            Payload = payload,
            Status = MessageStatus.Success,
            ProcessedAt = DateTime.UtcNow,
        };
        db.IntegrationMessages.Add(msg);
        await db.SaveChangesAsync(ct);
        return new ErpExchangeDto(msg.Id, Mode, "Outbound", documentType, reference, payload, "Simulated: logged, not sent to an ERP");
    }
}
