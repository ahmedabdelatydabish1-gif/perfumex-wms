using System.ComponentModel.DataAnnotations;
using PerfumexWms.Domain.Outbound;

namespace PerfumexWms.Application.Outbound;

public record ShipmentDto(
    Guid Id,
    string ShipmentNumber,
    Guid SalesOrderId,
    string SalesOrderNumber,
    Guid WarehouseId,
    string? Carrier,
    string? TrackingNumber,
    string? ShippingMethod,
    string? DestinationAddress,
    string Status,
    int TotalPackages,
    decimal TotalWeight,
    Guid? ConsolidationId,
    DateTimeOffset? ShippedAt,
    DateTimeOffset? DeliveredAt);

public record CreateShipmentRequest(
    [Required] Guid SalesOrderId,
    [Required] Guid WarehouseId,
    string? Carrier = null,
    string? TrackingNumber = null,
    string? ShippingMethod = null,
    string? DestinationAddress = null);

public record ConsolidateShipmentsRequest(
    [Required] IReadOnlyCollection<Guid> ShipmentIds,
    [Required] string Carrier,
    string? DestinationHub = null);

public record ShipmentConsolidationDto(
    Guid Id,
    string ConsolidationNumber,
    string Carrier,
    string? DestinationHub,
    string Status);

public record CreateDispatchRequest(
    [Required] Guid ShipmentId,
    [Required] string VehicleNumber,
    [Required] string DriverName,
    string? DriverPhone = null,
    string? SealNumber = null);

public record DispatchDto(
    Guid Id,
    string DispatchNumber,
    Guid ShipmentId,
    string VehicleNumber,
    string DriverName,
    string? DriverPhone,
    string? SealNumber,
    DateTimeOffset DispatchedAt,
    string? DispatchedBy);

public record CreateLoadingSessionRequest(
    [Required] Guid ShipmentId,
    [Required] string VehicleNumber,
    [Range(1, int.MaxValue)] int TotalExpectedPackages);

public record ScanLoadingPackageRequest(
    [Required] Guid LoadingSessionId,
    [Required] string ScannedPackageBarcode);

public record LoadingSessionDto(
    Guid Id,
    string SessionNumber,
    Guid ShipmentId,
    string VehicleNumber,
    int TotalExpectedPackages,
    int TotalLoadedPackages,
    string Status);

public record RecordDeliveryConfirmationRequest(
    [Required] Guid ShipmentId,
    [Required] string Status,
    string? ReceivedBy = null,
    DateTimeOffset? DeliveryDate = null,
    string? ProofOfDeliveryNotes = null,
    string? CarrierStatusUpdate = null,
    // tasks20 T145: the photo or signature, uploaded first through POST /api/v1/documents/upload.
    Guid? ProofDocumentId = null);

public record DeliveryConfirmationDto(
    Guid Id,
    Guid ShipmentId,
    string Status,
    string? ReceivedBy,
    DateTimeOffset DeliveryDate,
    string? ProofOfDeliveryNotes,
    string? CarrierStatusUpdate);
