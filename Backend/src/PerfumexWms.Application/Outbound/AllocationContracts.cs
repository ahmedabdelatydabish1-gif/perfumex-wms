using System.ComponentModel.DataAnnotations;
using PerfumexWms.Domain.Outbound;

namespace PerfumexWms.Application.Outbound;

public record AllocationDto(
    Guid Id,
    Guid SalesOrderId,
    Guid SalesOrderLineId,
    Guid WarehouseId,
    Guid LocationId,
    string LocationCode,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    Guid? ProductVariantId,
    Guid? BatchId,
    string? BatchNumber,
    DateTime? BatchExpiryDate,
    decimal AllocatedQuantity,
    string Status,
    string StrategyUsed,
    DateTimeOffset? ReservedUntil,
    string? Notes);

public record AllocateSalesOrderRequest(
    [Required] Guid SalesOrderId,
    AllocationStrategy? PreferredStrategy,
    bool AllowPartial = true,
    string? Notes = null);

public record AllocationPreviewItemDto(
    Guid SalesOrderLineId,
    Guid ItemId,
    string ItemSku,
    decimal RequestedQuantity,
    decimal EligibleQuantity,
    Guid LocationId,
    string LocationCode,
    Guid? BatchId,
    string? BatchNumber,
    DateTime? ExpiryDate,
    int RemainingShelfLifeDays,
    string StrategyUsed,
    // The balance row chosen (the allocation reserves exactly this row), and why less than requested was found, if so.
    Guid? StockBalanceId = null,
    string? Note = null);

public record ManualBatchOverrideRequest(
    [Required] Guid AllocationId,
    [Required] Guid NewBatchId,
    [Required] string Reason);

public record ReservationDto(
    Guid Id,
    Guid SalesOrderId,
    Guid WarehouseId,
    Guid ItemId,
    decimal Quantity,
    DateTimeOffset ReservedUntil,
    int Priority,
    string Status,
    string? CancellationReason,
    string? Notes);

public record CreateReservationRequest(
    [Required] Guid SalesOrderId,
    [Required] Guid WarehouseId,
    [Required] Guid ItemId,
    [Range(0.0001, double.MaxValue)] decimal Quantity,
    DateTimeOffset? ReservedUntil,
    Guid? SalesOrderLineId = null,
    Guid? BatchId = null,
    int Priority = 1,
    string? Notes = null);

public record CancelReservationRequest(
    [Required] string Reason,
    string? ApprovedBy = null);
