using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Returns;

public class DamageReport : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    public Guid CompanyId { get; set; }
    public Guid WarehouseId { get; set; }
    public string ReportNumber { get; set; } = string.Empty;
    public Guid ItemId { get; set; }
    public Guid? BatchId { get; set; }
    public Guid LocationId { get; set; }
    public decimal DamagedQuantity { get; set; }
    public string IncidentReason { get; set; } = "ForkliftDrop"; // BrokenBottle, Leakage, ForkliftDrop, WaterDamage
    public string? PhotoProofUrl { get; set; }
    public string Status { get; set; } = "Reported"; // Reported, Approved, WrittenOff
    public string ReportedByUserId { get; set; } = string.Empty;
}

public class LossReport : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    public Guid CompanyId { get; set; }
    public Guid WarehouseId { get; set; }
    public string ReportNumber { get; set; } = string.Empty;
    public Guid ItemId { get; set; }
    public Guid? BatchId { get; set; }
    public decimal LostQuantity { get; set; }
    public string LossType { get; set; } = "CycleCountVariance"; // Discrepancy, Theft, Evaporation
    public string Status { get; set; } = "UnderReview";
    public string ReportedByUserId { get; set; } = string.Empty;
}

public class WriteOff : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    public Guid CompanyId { get; set; }
    public Guid WarehouseId { get; set; }
    public string WriteOffNumber { get; set; } = string.Empty;
    public Guid ItemId { get; set; }
    public Guid? BatchId { get; set; }
    public decimal Quantity { get; set; }
    public decimal TotalCostValue { get; set; }
    public string DisposalMethod { get; set; } = "HazardousChemicalIncineration";
    public string Status { get; set; } = "PendingApproval"; // PendingApproval, Approved, Executed, Rejected
    public string? ApprovedByUserId { get; set; }
    public DateTime? ExecutedAt { get; set; }
    public string? EvidenceDocumentUrl { get; set; }
}
