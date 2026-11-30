using System.Text.Json;

namespace PerfumexWms.Application.Plans;

/// <summary>
/// CP-5 plans (docs/AI_HOOKUP.md, tasks20 T177-T185): deterministic planners; the backend re-checks hard limits and a plan with
/// violations cannot be accepted. Accepting records the decision; it does not execute anything.
/// </summary>
public interface IPlanService
{
    Task<PlanDto> CreateAsync(CreatePlanRequest request, CancellationToken ct = default);
    Task<PlanDto> GetAsync(Guid id, CancellationToken ct = default);
    Task<PlanDto> AcceptAsync(Guid id, CancellationToken ct = default);
    /// <summary>Slotting what-if (T184): walking before and after, without storing a plan.</summary>
    Task<WhatIfDto> WhatIfAsync(Guid warehouseId, int days, CancellationToken ct = default);
    Task<IReadOnlyList<CartonTypeDto>> ListCartonTypesAsync(CancellationToken ct = default);
    Task<CartonTypeDto> CreateCartonTypeAsync(CreateCartonTypeRequest request, CancellationToken ct = default);
    Task<CartonTypeDto> SetCartonPaddingAsync(Guid cartonTypeId, string paddingType, CancellationToken ct = default);
    Task<IReadOnlyList<PalletTypeDto>> ListPalletTypesAsync(CancellationToken ct = default);
    Task<PalletTypeDto> CreatePalletTypeAsync(CreatePalletTypeRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<VehicleTypeDto>> ListVehicleTypesAsync(CancellationToken ct = default);
    Task<VehicleTypeDto> CreateVehicleTypeAsync(CreateVehicleTypeRequest request, CancellationToken ct = default);
}

/// <summary>
/// kind: carton (SalesOrder), pallet (SalesOrder, options.palletTypeId), load (Warehouse, options.vehicleTypeId, options.shipmentIds in route
/// order), slotting (Warehouse, options.days), pick (SalesOrder).
/// </summary>
public sealed record CreatePlanRequest(string Kind, string EntityType, Guid EntityId, JsonElement? Options);

public sealed record PlanViolationDto(string Code, string Message, string? Subject);

public sealed record PlanDto(Guid Id, string Kind, string EntityType, Guid? EntityId, string Status, JsonElement Plan, IReadOnlyList<PlanViolationDto> Violations,
    bool CanAccept, string? Summary, string CreatedByUserId, string? AcceptedByUserId, DateTime? AcceptedAt, DateTime CreatedAt);

public sealed record WhatIfDto(Guid WarehouseId, int Days, long WalkingBefore, long WalkingAfter, decimal SavingPercent, int Moves, string DistanceNote);

public sealed record CartonTypeDto(Guid Id, string Code, string Name, decimal InnerLength, decimal InnerWidth, decimal InnerHeight, decimal MaxWeight,
    decimal TareWeight, string PaddingType, bool IsFragileSuitable);
public sealed record CreateCartonTypeRequest(string Code, string Name, decimal InnerLength, decimal InnerWidth, decimal InnerHeight, decimal MaxWeight,
    decimal TareWeight, string PaddingType);
public sealed record PalletTypeDto(Guid Id, string Code, string Name, decimal LengthCm, decimal WidthCm, decimal MaxHeightCm, decimal MaxWeightKg);
public sealed record CreatePalletTypeRequest(string Code, string Name, decimal LengthCm, decimal WidthCm, decimal MaxHeightCm, decimal MaxWeightKg);
public sealed record VehicleTypeDto(Guid Id, string Code, string Name, decimal MaxPayloadKg, int PalletPlaces, decimal MaxFlammableLitres);
public sealed record CreateVehicleTypeRequest(string Code, string Name, decimal MaxPayloadKg, int PalletPlaces, decimal MaxFlammableLitres);
