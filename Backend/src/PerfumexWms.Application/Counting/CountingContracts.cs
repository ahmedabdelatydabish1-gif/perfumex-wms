using PerfumexWms.Domain.Counting;

namespace PerfumexWms.Application.Counting;

public record CreateCycleCountRequest(
    Guid WarehouseId,
    CycleCountScopeType ScopeType,
    bool IsBlindCount,
    decimal VarianceThresholdPercent,
    List<Guid> LocationIds
);

public record RecordCountRequest(
    Guid CycleCountLineId,
    decimal CountedQuantity,
    Guid CounterUserId
);

public record CreatePhysicalInventoryRequest(
    Guid WarehouseId,
    bool FreezeMovements
);

public record CreateStockAdjustmentRequest(
    Guid WarehouseId,
    string ReasonCode,
    Guid RequestedByUserId,
    List<StockAdjustmentLineItem> Lines
);

public record StockAdjustmentLineItem(
    Guid ItemId,
    Guid LocationId,
    Guid? BatchId,
    decimal QuantityDelta,
    decimal PreviousQuantity,
    decimal NewQuantity,
    decimal UnitCost
);

public record VarianceInvestigationRequest(
    Guid CycleCountLineId,
    string DiscrepancyReason,
    string RootCause,
    Guid InvestigatedByUserId
);


/// <summary>
/// One line of a count sheet as the counter sees it (tasks20 T131). In a blind count <see cref="SystemQuantity"/> and
/// <see cref="Variance"/> are null: the counter counts what is there, not what the system expects.
/// </summary>
public sealed record CountSheetLineDto(Guid LineId, string LocationCode, string ItemSku, string ItemName, string? BatchNumber,
    decimal? SystemQuantity, decimal? CountedQuantity, decimal? Variance, string Status, int Attempts);

public sealed record CountSheetDto(Guid CycleCountId, string CountNumber, bool IsBlindCount, string Status, decimal VarianceThresholdPercent,
    Guid? StockAdjustmentId, IReadOnlyList<CountSheetLineDto> Lines);

/// <summary>The counted quantity; the counter is the signed-in user, never a value in the request.</summary>
public sealed record RecordCountBody(Guid CycleCountLineId, decimal CountedQuantity);

public sealed record RejectAdjustmentRequest(string Reason);

/// <summary>A count in a list: no quantities, so a blind count stays blind (tasks20 T131).</summary>
public sealed record CycleCountSummaryDto(Guid Id, string CountNumber, string Status, bool IsBlindCount, int Lines, int Counted, Guid? StockAdjustmentId,
    string? AdjustmentStatus, DateTime ScheduledDate);
