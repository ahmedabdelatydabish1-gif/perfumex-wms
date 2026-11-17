namespace PerfumexWms.Application.PerfumeOps;

public record BulkContainerDto(
    Guid Id,
    string ContainerCode,
    Guid ItemId,
    Guid LocationId,
    decimal NetVolumeLiters,
    decimal DensityRefGramsPerMl,
    decimal CurrentGrossWeightKg,
    string Status
);

public record BulkWithdrawalRequest(
    decimal Quantity,
    string Uom, // L, ml, Kg, g
    string ReferenceNumber,
    string Reason
);

public record BulkMovementResultDto(
    Guid MovementId,
    decimal ConvertedLiters,
    decimal ConvertedKg,
    decimal RemainingVolumeLiters
);

public record SellabilityPolicyDto(
    string ConditionCode,
    bool IsSellableB2B,
    bool IsSellableRetail,
    decimal MaxDiscountPercentageAllowed,
    bool RequireManagerApproval
);
