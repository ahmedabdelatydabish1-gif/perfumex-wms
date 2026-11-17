namespace PerfumexWms.Application.PerfumeOps;

public record CreateDecantingOrderRequest(
    Guid WarehouseId,
    Guid SourceItemId,
    Guid SourceBatchId,
    Guid SourceLocationId,
    decimal PlannedVolumeMl,
    Guid TargetDecantSkuId,
    decimal BottleSizeMl,
    int PlannedOutputBottles,
    List<DecantingMaterialRequirementDto> PackagingMaterials
);

public record DecantingMaterialRequirementDto(Guid ItemId, string MaterialType, decimal Quantity);

public record RecordActualDecantingRequest(
    decimal ActualUsedVolumeMl,
    int ActualOutputBottles,
    decimal ActualLossMl,
    string LossReason,
    Guid DestinationLocationId
);

public record DecantingQcRequest(bool Passed, string Notes);

public record DecantingDto(
    Guid Id,
    string OrderNumber,
    Guid SourceItemId,
    Guid TargetDecantSkuId,
    decimal PlannedSourceVolumeMl,
    decimal ActualSourceVolumeUsedMl,
    int PlannedOutputBottles,
    int ActualOutputBottles,
    decimal ActualLossPercentage,
    string Status,
    bool RequiresSupervisorApproval,
    string? ProducedBarcode
);
