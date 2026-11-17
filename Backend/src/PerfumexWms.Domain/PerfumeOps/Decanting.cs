using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.PerfumeOps;

public enum DecantingStatus
{
    Draft = 1,
    Reserved = 2,
    InProgress = 3,
    PendingQc = 4,
    PendingApproval = 5,
    Approved = 6,
    Completed = 7,
    Cancelled = 8
}

public class DecantingOrder : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    public Guid CompanyId { get; set; }
    public Guid WarehouseId { get; set; }
    public string OrderNumber { get; set; } = string.Empty;
    public Guid SourceItemId { get; set; }
    public PerfumexWms.Domain.MasterData.Item? SourceItem { get; set; }
    public decimal PlannedSourceQuantity => PlannedSourceVolumeMl;
    public decimal ActualSourceQuantity => ActualSourceVolumeUsedMl;
    public decimal TotalLossQuantity => ActualLossMl;
    public decimal LossPercentage => ActualSourceVolumeUsedMl > 0 ? (ActualLossMl / ActualSourceVolumeUsedMl) * 100 : 0m;
    public Guid SourceBatchId { get; set; }
    public Guid SourceLocationId { get; set; }
    public decimal PlannedSourceVolumeMl { get; set; }
    public decimal ActualSourceVolumeUsedMl { get; set; }

    public Guid TargetDecantSkuId { get; set; }
    public decimal BottleSizeMl { get; set; }
    public int PlannedOutputBottles { get; set; }
    public int ActualOutputBottles { get; set; }

    public decimal ExpectedLossPercentage { get; set; } = 2.0m;
    public decimal LossThresholdPercentage { get; set; } = 5.0m;
    public decimal ActualLossMl { get; set; }
    public decimal ActualLossPercentage { get; set; }

    public DecantingStatus Status { get; set; } = DecantingStatus.Draft;
    public bool RequiresSupervisorApproval { get; set; }
    public string? ApprovalNotes { get; set; }
    public string? ApprovedByUserId { get; set; }
    public DateTime? ApprovedAt { get; set; }

    public Guid? ProducedBatchId { get; set; }
    public string? ProducedBarcode { get; set; }

    public ICollection<DecantingLine> PackagingMaterialLines { get; set; } = new List<DecantingLine>();
    public ICollection<DecantingOutput> Outputs { get; set; } = new List<DecantingOutput>();
    public ICollection<DecantingLoss> Losses { get; set; } = new List<DecantingLoss>();
}

public class DecantingLine : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid DecantingOrderId { get; set; }
    public Guid MaterialItemId { get; set; } // Bottle, Sprayer, Cap, Label, Box
    public string MaterialType { get; set; } = "Packaging";
    public decimal RequiredQuantity { get; set; }
    public decimal ReservedQuantity { get; set; }
    public decimal ConsumedQuantity { get; set; }
    public Guid? StorageLocationId { get; set; }
}

public class DecantingOutput : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid DecantingOrderId { get; set; }
    public Guid ProducedBatchId { get; set; }
    public string Barcode { get; set; } = string.Empty;
    public int QuantityBottles { get; set; }
    public decimal VolumePerBottleMl { get; set; }
    public Guid DestinationLocationId { get; set; }
    public bool QcPassed { get; set; }
    public string? QcNotes { get; set; }
    public string? InspectedByUserId { get; set; }
    public DateTime? InspectedAt { get; set; }
}

public class DecantingLoss : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid DecantingOrderId { get; set; }
    public decimal LossVolumeMl { get; set; }
    public string Reason { get; set; } = string.Empty; // Evaporation, Spillage, Equipment Residue, Defective Bottle
    public bool Approved { get; set; }
    public string? SupervisorUserId { get; set; }
}
