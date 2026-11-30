namespace PerfumexWms.Application.Integration;

/// <summary>
/// The ERP boundary (tasks20 T153, F72). Only <c>SimulatedErpAdapter</c> exists: no real ERP is connected, and the UI labels it
/// Simulated. Outbound documents are built from real WMS records and logged as integration messages; inbound sales and purchase
/// orders are logged for a person to turn into drafts, never posted automatically.
/// </summary>
public interface IErpAdapter
{
    string Mode { get; }
    Task<ErpExchangeDto> ExportGoodsReceiptAsync(Guid grnId, CancellationToken ct = default);
    Task<ErpExchangeDto> ExportShipmentConfirmationAsync(Guid shipmentId, CancellationToken ct = default);
    Task<ErpExchangeDto> ExportStockLevelsAsync(Guid warehouseId, CancellationToken ct = default);
    Task<ErpExchangeDto> ImportOrderAsync(ErpImportOrderRequest request, CancellationToken ct = default);
}

/// <summary>OrderType is SalesOrder or PurchaseOrder; Payload is the ERP document as received.</summary>
public sealed record ErpImportOrderRequest(string OrderType, string ExternalReference, string Payload);

public sealed record ErpExchangeDto(Guid MessageId, string Mode, string Direction, string DocumentType, string Reference, string Payload, string Status);
