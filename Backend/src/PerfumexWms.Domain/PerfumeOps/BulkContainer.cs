using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.PerfumeOps;

public class BulkContainer : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    public Guid CompanyId { get; set; }
    public Guid WarehouseId { get; set; }
    public string ContainerCode { get; set; } = string.Empty;
    public Guid ItemId { get; set; }
    public Guid BatchId { get; set; }
    public Guid LocationId { get; set; }
    public decimal CurrentGrossWeightKg { get; set; }
    public decimal TareWeightKg { get; set; }
    public decimal NetVolumeLiters { get; set; }
    public decimal DensityRefGramsPerMl { get; set; } = 0.950m; // Fragrance oil density varies
    public string Status { get; set; } = "Active"; // Active, Low, Empty, Quarantined
    public DateTime? LastWithdrawalDate { get; set; }
}

public class BulkStockMovement : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid BulkContainerId { get; set; }
    public string MovementType { get; set; } = "Withdrawal"; // Withdrawal, Replenishment, Adjustment
    public decimal Amount { get; set; }
    public string UnitOfMeasure { get; set; } = "L"; // L, ml, Kg, g
    public decimal ConvertedLiters { get; set; }
    public decimal ConvertedKg { get; set; }
    public decimal DensityUsed { get; set; }
    public string ReferenceNumber { get; set; } = string.Empty;
    public string PerformedByUserId { get; set; } = string.Empty;
    public string? Reason { get; set; }
}

public class SellabilityPolicy : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public string ConditionCode { get; set; } = "Tester"; // Tester, Opened, Sample, Damaged, Normal
    public bool IsSellableB2B { get; set; }
    public bool IsSellableRetail { get; set; }
    public decimal MaxDiscountPercentageAllowed { get; set; }
    public bool RequireManagerApproval { get; set; }
    public string AllowedChannels { get; set; } = "Outlet,Staff";
}
