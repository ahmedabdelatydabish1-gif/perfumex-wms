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
