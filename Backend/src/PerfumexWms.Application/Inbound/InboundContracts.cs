namespace PerfumexWms.Application.Inbound;

public record CreateAsnRequest(
    Guid SupplierId,
    string? PoReference,
    DateTime ExpectedArrivalDate,
    Guid WarehouseId,
    string? VehicleInfo,
    string? ShippingReference,
    string? CarrierName,
    string? Notes,
    List<CreateAsnLineRequest> Lines);

public record CreateAsnLineRequest(
    Guid ItemId,
    decimal ExpectedQuantity,
    Guid UomId,
    Guid? ProductVariantId = null,
    string? ExpectedBatchCode = null,
    DateTime? ExpectedExpiryDate = null,
    string? Notes = null);

public record AsnDto(
    Guid Id,
    string AsnNumber,
    Guid SupplierId,
    string? SupplierName,
    string? PoReference,
    DateTime ExpectedArrivalDate,
    Guid WarehouseId,
    string? WarehouseName,
    string? VehicleInfo,
    string? ShippingReference,
    string? CarrierName,
    string Status,
    string? Notes,
    DateTime? ArrivedAt,
    DateTime? CompletedAt,
    List<AsnLineDto> Lines);

public record AsnLineDto(
    Guid Id,
    Guid AsnId,
    Guid ItemId,
    string? ItemSku,
    string? ItemName,
    Guid? ProductVariantId,
    decimal ExpectedQuantity,
    decimal ReceivedQuantity,
    Guid UomId,
    string? UomCode,
    string? ExpectedBatchCode,
    DateTime? ExpectedExpiryDate,
    string? Notes);

public record CreateAppointmentRequest(
    Guid? AsnId,
    Guid WarehouseId,
    Guid DockLocationId,
    DateTime ScheduledStartTime,
    DateTime ScheduledEndTime,
    string? VehicleInfo,
    string? DriverName,
    string? DriverContact,
    int ExpectedPallets,
    int ExpectedCartons,
    string? AssignedTeam,
    string? Notes);

public record InboundAppointmentDto(
    Guid Id,
    string AppointmentNumber,
    Guid? AsnId,
    string? AsnNumber,
    Guid WarehouseId,
    string? WarehouseName,
    Guid DockLocationId,
    string? DockBarcode,
    DateTime ScheduledStartTime,
    DateTime ScheduledEndTime,
    string? VehicleInfo,
    string? DriverName,
    string? DriverContact,
    int ExpectedPallets,
    int ExpectedCartons,
    string? AssignedTeam,
    string Status,
    DateTime? ActualArrivalTime,
    DateTime? ActualDepartureTime,
    string? Notes);

public record StartReceivingSessionRequest(
    Guid WarehouseId,
    Guid? AsnId = null,
    Guid? AppointmentId = null,
    Guid? ReceivingLocationId = null,
    bool IsUnplanned = false,
    string? Notes = null);

public record ReceivingSessionDto(
    Guid Id,
    string SessionNumber,
    Guid WarehouseId,
    string? WarehouseName,
    Guid? AsnId,
    string? AsnNumber,
    Guid? AppointmentId,
    string? AppointmentNumber,
    Guid? ReceivingLocationId,
    string? ReceivingLocationBarcode,
    Guid? AssignedUserId,
    bool IsUnplanned,
    string Status,
    DateTime StartedAt,
    DateTime? CompletedAt,
    string? Notes);

public record ReceiveLineScanRequest(
    Guid ReceivingSessionId,
    Guid ItemId,
    decimal Quantity,
    Guid UomId,
    Guid? ProductVariantId = null,
    string? BatchNumber = null,
    DateTime? ManufacturingDate = null,
    DateTime? ExpiryDate = null,
    string? SerialNumber = null,
    Guid? DestinationLocationId = null,
    Guid? ProductConditionId = null,
    string? PalletBarcode = null,
    string? Notes = null);

public record PostGrnRequest(
    Guid ReceivingSessionId,
    string? PoReference = null,
    string? InvoiceNumber = null,
    string? DeliveryNoteNumber = null,
    string? Notes = null);

public record GrnDto(
    Guid Id,
    string GrnNumber,
    Guid WarehouseId,
    string? WarehouseName,
    Guid? SupplierId,
    string? SupplierName,
    Guid? AsnId,
    string? AsnNumber,
    Guid? ReceivingSessionId,
    string? PoReference,
    string? InvoiceNumber,
    string? DeliveryNoteNumber,
    bool IsUnplanned,
    DateTime ReceivedAt,
    string PostingStatus,
    Guid? PostedStockTransactionId,
    string? Notes,
    List<GrnLineDto> Lines,
    List<ReceivingVarianceDto> Variances);

public record GrnLineDto(
    Guid Id,
    Guid GrnId,
    Guid ItemId,
    string? ItemSku,
    string? ItemName,
    Guid? ProductVariantId,
    decimal ExpectedQuantity,
    decimal ReceivedQuantity,
    Guid UomId,
    string? UomCode,
    Guid? BatchId,
    string? BatchNumber,
    DateTime? ManufacturingDate,
    DateTime? ExpiryDate,
    Guid? SerialId,
    string? SerialNumber,
    Guid? DestinationLocationId,
    string? DestinationLocationBarcode,
    string? Notes);

public record ReceivingVarianceDto(
    Guid Id,
    Guid GrnId,
    Guid ItemId,
    string? ItemSku,
    decimal ExpectedQuantity,
    decimal ReceivedQuantity,
    Guid UomId,
    string? UomCode,
    string VarianceType,
    decimal VarianceQuantity,
    bool RequiresApproval,
    string ApprovalStatus,
    string? ApprovedByUserId,
    DateTime? ApprovedAt,
    string? Notes);

public record CreateCrossDockRequest(
    Guid GrnId,
    Guid SalesOrderId,
    Guid ItemId,
    decimal Quantity,
    Guid UomId,
    Guid StagingLocationId,
    bool RequiresQcPass = true,
    string? Notes = null);

public record CrossDockOrderDto(
    Guid Id,
    string CrossDockNumber,
    Guid GrnId,
    string? GrnNumber,
    Guid SalesOrderId,
    Guid ItemId,
    string? ItemSku,
    string? ItemName,
    decimal Quantity,
    Guid UomId,
    string? UomCode,
    Guid StagingLocationId,
    string? StagingLocationBarcode,
    bool RequiresQcPass,
    bool QcPassed,
    string Status,
    string? Notes);

public record CreateSupplierReturnRequest(
    Guid SupplierId,
    Guid WarehouseId,
    Guid? OriginalGrnId,
    string ReasonCode,
    string? Notes,
    List<CreateSupplierReturnLineRequest> Lines);

public record CreateSupplierReturnLineRequest(
    Guid ItemId,
    decimal Quantity,
    Guid UomId,
    Guid? BatchId = null,
    Guid? SerialId = null,
    Guid? SourceLocationId = null,
    string? Reason = null);

public record ConfirmDispatchSupplierReturnRequest(
    Guid? SupplierId = null,
    string? Notes = null);

public record SupplierReturnDto(
    Guid Id,
    string ReturnNumber,
    Guid SupplierId,
    string? SupplierName,
    Guid WarehouseId,
    string? WarehouseName,
    Guid? OriginalGrnId,
    string? OriginalGrnNumber,
    string ReasonCode,
    string Status,
    string? ApprovedByUserId,
    DateTime? ApprovedAt,
    Guid? PostedStockTransactionId,
    string? Notes,
    List<SupplierReturnLineDto> Lines);

public record SupplierReturnLineDto(
    Guid Id,
    Guid SupplierReturnId,
    Guid ItemId,
    string? ItemSku,
    string? ItemName,
    decimal Quantity,
    Guid UomId,
    string? UomCode,
    Guid? BatchId,
    string? BatchNumber,
    Guid? SerialId,
    string? SerialNumber,
    Guid? SourceLocationId,
    string? SourceLocationBarcode,
    string? Reason,
    bool IsPicked);
