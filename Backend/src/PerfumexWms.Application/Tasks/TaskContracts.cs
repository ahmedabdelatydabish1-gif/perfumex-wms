using PerfumexWms.Domain.Tasks;

namespace PerfumexWms.Application.Tasks;

public sealed record WarehouseTaskDto(
    Guid Id,
    string TaskNumber,
    Guid WarehouseId,
    string? WarehouseName,
    Guid? ZoneId,
    string? ZoneName,
    string Type,
    string Status,
    string Priority,
    Guid? SourceLocationId,
    string? SourceLocationBarcode,
    Guid? DestinationLocationId,
    string? DestinationLocationBarcode,
    Guid? ItemId,
    string? ItemSku,
    string? ItemName,
    decimal Quantity,
    string? UomCode,
    Guid? AssignedUserId,
    string? AssignedUserName,
    DateTime? AssignedAt,
    DateTime? StartedAt,
    DateTime? CompletedAt,
    string? FailureReason,
    bool IsBlocked);

public sealed record CreateWarehouseTaskRequest(
    Guid WarehouseId,
    TaskType Type,
    TaskPriority Priority,
    Guid? ZoneId,
    Guid? SourceLocationId,
    Guid? DestinationLocationId,
    Guid? ItemId,
    decimal Quantity,
    Guid? UomId,
    string? SourceDocumentType,
    Guid? SourceDocumentId);

public sealed record AssignTaskRequest(
    Guid TaskId,
    Guid UserId,
    string? Reason);

public sealed record FailTaskRequest(
    Guid TaskId,
    string Reason);

public sealed record PutawayTaskDto(
    Guid Id,
    Guid WarehouseTaskId,
    string TaskNumber,
    Guid SourceLocationId,
    string SourceLocationBarcode,
    Guid SuggestedDestinationLocationId,
    string SuggestedDestinationLocationBarcode,
    Guid? ActualDestinationLocationId,
    string? ActualDestinationLocationBarcode,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    decimal Quantity,
    bool IsOverridden,
    string? OverrideReason,
    string Status);

public sealed record ExecutePutawayScanRequest(
    Guid PutawayTaskId,
    string ScannedSourceLocation,
    string ScannedItemOrBarcode,
    decimal ScannedQuantity,
    string ScannedDestinationLocation,
    string? OverrideReason);

public sealed record InternalTransferDto(
    Guid Id,
    string TransferNumber,
    Guid WarehouseId,
    Guid SourceLocationId,
    string SourceLocationBarcode,
    Guid DestinationLocationId,
    string DestinationLocationBarcode,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    decimal Quantity,
    string Status,
    string ReasonCode,
    Guid? PostedStockTransactionId,
    Guid? BatchId = null,
    string? BatchNumber = null);

public sealed record CreateInternalTransferRequest(
    Guid WarehouseId,
    Guid SourceLocationId,
    Guid DestinationLocationId,
    Guid ItemId,
    decimal Quantity,
    Guid UomId,
    string? ReasonCode,
    Guid? BatchId = null);

public sealed record InterWarehouseTransferDto(
    Guid Id,
    string TransferNumber,
    Guid SourceWarehouseId,
    string SourceWarehouseName,
    Guid DestinationWarehouseId,
    string DestinationWarehouseName,
    string Status,
    string? ShippingCarrier,
    string? TrackingNumber,
    DateTime? ShippedAt,
    DateTime? ReceivedAt,
    DateTime? ClosedAt,
    IReadOnlyList<TransferLineDto> Lines,
    IReadOnlyList<TransferVarianceDto> Variances);

public sealed record TransferLineDto(
    Guid Id,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    decimal RequestedQuantity,
    decimal ShippedQuantity,
    decimal ReceivedQuantity,
    string Status);

public sealed record TransferVarianceDto(
    Guid Id,
    Guid LineId,
    Guid ItemId,
    string ItemSku,
    decimal ShippedQuantity,
    decimal ReceivedQuantity,
    decimal VarianceQuantity,
    string InvestigationStatus,
    string? RootCause,
    string? ResolutionNotes);

public sealed record CreateInterWarehouseTransferRequest(
    Guid SourceWarehouseId,
    Guid DestinationWarehouseId,
    string? Notes,
    IReadOnlyList<CreateTransferLineItemRequest> Lines);

public sealed record CreateTransferLineItemRequest(
    Guid ItemId,
    decimal Quantity,
    Guid UomId,
    Guid? BatchId,
    Guid? SerialId);

public sealed record ReceiveTransferScanRequest(
    Guid InterWarehouseTransferId,
    Guid TransferLineId,
    string ScannedBarcode,
    decimal ReceivedQuantity,
    Guid DestinationLocationId);

public sealed record ReconcileVarianceRequest(
    Guid VarianceId,
    string InvestigationStatus, // LostConfirmed, ExceptionApproved, Resolved
    string RootCause,
    string ResolutionNotes);

public sealed record WarehouseExceptionDto(
    Guid Id,
    string ExceptionNumber,
    Guid WarehouseId,
    string ExceptionType,
    string Severity,
    string Description,
    Guid? RelatedTaskId,
    Guid? LocationId,
    string? LocationBarcode,
    Guid? ItemId,
    string? ItemSku,
    string Status,
    string? ResolutionAction,
    DateTime? ResolvedAt);

public sealed record CreateExceptionRequest(
    Guid WarehouseId,
    string ExceptionType,
    string Severity,
    string Description,
    Guid? RelatedTaskId,
    Guid? LocationId,
    Guid? ItemId);

public sealed record ResolveExceptionRequest(
    Guid ExceptionId,
    string ResolutionAction,
    string ResolutionNotes);
