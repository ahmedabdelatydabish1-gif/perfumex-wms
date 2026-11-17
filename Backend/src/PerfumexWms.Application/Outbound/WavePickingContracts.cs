using System.ComponentModel.DataAnnotations;
using PerfumexWms.Domain.Outbound;

namespace PerfumexWms.Application.Outbound;

public record WaveDto(
    Guid Id,
    string WaveNumber,
    Guid WarehouseId,
    string PickingMethod,
    string Status,
    int Priority,
    string? AssignedTeam,
    decimal TotalQuantity,
    int TotalOrders,
    int TotalLines,
    DateTimeOffset? ReleasedAt,
    DateTimeOffset? CompletedAt,
    string? Notes,
    IReadOnlyCollection<WaveOrderDto> Orders);

public record WaveOrderDto(
    Guid Id,
    Guid SalesOrderId,
    string OrderNumber,
    int SequenceOrder,
    string Status);

public record CreateWaveRequest(
    [Required] Guid WarehouseId,
    [Required] PickingMethod PickingMethod,
    [Required] IReadOnlyCollection<Guid> SalesOrderIds,
    int Priority = 1,
    string? AssignedTeam = null,
    string? Notes = null);

public record PickingTaskDto(
    Guid Id,
    string TaskNumber,
    Guid WarehouseId,
    string PickingMethod,
    Guid? WaveId,
    Guid? SalesOrderId,
    Guid? AssignedUserId,
    Guid? StagingLocationId,
    string? Zone,
    string Status,
    decimal TotalRequestedQuantity,
    decimal TotalPickedQuantity,
    DateTimeOffset? StartedAt,
    DateTimeOffset? CompletedAt,
    IReadOnlyCollection<PickingLineDto> Lines);

public record PickingLineDto(
    Guid Id,
    Guid PickingTaskId,
    Guid SalesOrderLineId,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    Guid FromLocationId,
    string FromLocationCode,
    string FromLocationBarcode,
    Guid? BatchId,
    string? BatchNumber,
    decimal RequestedQuantity,
    decimal PickedQuantity,
    int SequenceNumber,
    string? ToteBarcode,
    string Status);

public record ScanPickRequest(
    [Required] Guid PickingTaskId,
    [Required] Guid PickingLineId,
    [Required] string ScannedLocationBarcode,
    [Required] string ScannedItemBarcode,
    [Range(0.0001, double.MaxValue)] decimal Quantity,
    string? ScannedBatchNumber = null,
    string? ToteBarcode = null);

public record ShortPickRequest(
    [Required] Guid PickingTaskId,
    [Required] Guid PickingLineId,
    [Range(0, double.MaxValue)] decimal PickedQuantity,
    [Required] string Reason,
    string? Notes = null);

public record ShortPickResultDto(
    Guid ShortPickRecordId,
    Guid PickingLineId,
    decimal RequestedQuantity,
    decimal PickedQuantity,
    decimal ShortQuantity,
    string Reason,
    bool AlternateStockFound,
    Guid? AlternateLocationId,
    string ActionTaken);
