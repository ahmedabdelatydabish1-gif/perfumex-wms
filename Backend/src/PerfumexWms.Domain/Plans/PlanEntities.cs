using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Plans;

/// <summary>A pallet type (tasks20 T175): footprint, the highest a built pallet may be, and the weight it carries.</summary>
public sealed class PalletType : BaseEntity
{
    private PalletType() { }

    public PalletType(string code, string name, decimal lengthCm, decimal widthCm, decimal maxHeightCm, decimal maxWeightKg)
    {
        if (lengthCm <= 0 || widthCm <= 0 || maxHeightCm <= 0 || maxWeightKg <= 0) throw new ArgumentException("Dimensions and weight are positive.");
        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        LengthCm = lengthCm;
        WidthCm = widthCm;
        MaxHeightCm = maxHeightCm;
        MaxWeightKg = maxWeightKg;
        IsActive = true;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public decimal LengthCm { get; private set; }
    public decimal WidthCm { get; private set; }
    public decimal MaxHeightCm { get; private set; }
    public decimal MaxWeightKg { get; private set; }
    public bool IsActive { get; private set; }
}

/// <summary>
/// A vehicle type (tasks20 T175): payload, pallet places, and the most flammable liquid (litres) it may carry under the carrier's
/// dangerous-goods permit, entered by a person (0 = not allowed).
/// </summary>
public sealed class VehicleType : BaseEntity
{
    private VehicleType() { }

    public VehicleType(string code, string name, decimal maxPayloadKg, int palletPlaces, decimal maxFlammableLitres)
    {
        if (maxPayloadKg <= 0 || palletPlaces <= 0 || maxFlammableLitres < 0) throw new ArgumentException("Payload and pallet places are positive.");
        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        MaxPayloadKg = maxPayloadKg;
        PalletPlaces = palletPlaces;
        MaxFlammableLitres = maxFlammableLitres;
        IsActive = true;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public decimal MaxPayloadKg { get; private set; }
    public int PalletPlaces { get; private set; }
    public decimal MaxFlammableLitres { get; private set; }
    public bool IsActive { get; private set; }
}

public static class PlanKinds
{
    public const string Carton = "carton";
    public const string Pallet = "pallet";
    public const string Load = "load";
    public const string Slotting = "slotting";
    public const string Pick = "pick";
    public const string WhatIf = "what-if";
    public static readonly string[] All = [Carton, Pallet, Load, Slotting, Pick, WhatIf];
}

/// <summary>
/// A plan (docs/AI_HOOKUP.md CP-5, tasks20 T177-T179): made by a deterministic planner, re-checked by the backend against hard limits.
/// A plan with violations cannot be accepted. Accepting records the person; nothing is executed automatically.
/// </summary>
public sealed class AiPlan : BaseEntity
{
    private AiPlan() { }

    public AiPlan(Guid? warehouseId, string kind, string entityType, Guid? entityId, string optionsJson, string planJson, string violationsJson,
        int violationCount, string? summary, string createdByUserId)
    {
        WarehouseId = warehouseId;
        Kind = kind;
        EntityType = entityType;
        EntityId = entityId;
        OptionsJson = optionsJson;
        PlanJson = planJson;
        ViolationsJson = violationsJson;
        ViolationCount = violationCount;
        Summary = summary;
        Status = "Proposed";
        CreatedByUserId = createdByUserId;
    }

    public Guid? WarehouseId { get; private set; }
    public string Kind { get; private set; } = string.Empty;
    public string EntityType { get; private set; } = string.Empty;
    public Guid? EntityId { get; private set; }
    public string OptionsJson { get; private set; } = "{}";
    public string PlanJson { get; private set; } = "{}";
    public string ViolationsJson { get; private set; } = "[]";
    public int ViolationCount { get; private set; }
    public string? Summary { get; private set; }
    public string Status { get; private set; } = "Proposed";
    public string CreatedByUserId { get; private set; } = string.Empty;
    public string? AcceptedByUserId { get; private set; }
    public DateTime? AcceptedAt { get; private set; }

    public void Accept(string userId)
    {
        if (ViolationCount > 0) throw new InvalidOperationException("A plan with violations cannot be accepted.");
        if (Status != "Proposed") throw new InvalidOperationException("Only a proposed plan can be accepted.");
        Status = "Accepted";
        AcceptedByUserId = userId;
        AcceptedAt = DateTime.UtcNow;
    }
}
