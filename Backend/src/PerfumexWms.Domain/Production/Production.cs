using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Production;

public class ProductionIssue : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    public Guid CompanyId { get; set; }
    public Guid WarehouseId { get; set; }
    public string IssueNumber { get; set; } = string.Empty;
    public string ProductionOrderRef { get; set; } = string.Empty;
    public DateTime RequestedDate { get; set; } = DateTime.UtcNow;
    public string Status { get; set; } = "Draft"; // Draft, Picking, Issued, Cancelled
    public string? IssuedByUserId { get; set; }
    public DateTime? IssuedAt { get; set; }
    public ICollection<ProductionIssueLine> Lines { get; set; } = new List<ProductionIssueLine>();
}

public class ProductionIssueLine : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid ProductionIssueId { get; set; }
    public Guid ItemId { get; set; }
    public Guid? BatchId { get; set; }
    public Guid SourceLocationId { get; set; }
    public decimal RequestedQuantity { get; set; }
    public decimal IssuedQuantity { get; set; }
    public string Uom { get; set; } = "PCS";
}

public class ProductionReturn : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    public Guid CompanyId { get; set; }
    public Guid WarehouseId { get; set; }
    public string ReturnNumber { get; set; } = string.Empty;
    public string ProductionOrderRef { get; set; } = string.Empty;
    public string ReturnReason { get; set; } = string.Empty;
    public string Status { get; set; } = "PendingInspection"; // PendingInspection, Accepted, Quarantined
    public bool NeedsQcInspection { get; set; } = true;
    public ICollection<ProductionReturnLine> Lines { get; set; } = new List<ProductionReturnLine>();
}

public class ProductionReturnLine : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid ProductionReturnId { get; set; }
    public Guid ItemId { get; set; }
    public Guid? BatchId { get; set; }
    public decimal ReturnedQuantity { get; set; }
    public string ItemCondition { get; set; } = "OpenedUnused";
    public Guid StagingLocationId { get; set; }
    public bool IsRestocked { get; set; }
}

public class ProductionReceipt : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    public Guid CompanyId { get; set; }
    public Guid WarehouseId { get; set; }
    public string ReceiptNumber { get; set; } = string.Empty;
    public string ProductionOrderRef { get; set; } = string.Empty;
    public string Status { get; set; } = "Received"; // Received, InQC, PutawayReady, Completed
    public ICollection<ProductionReceiptLine> Lines { get; set; } = new List<ProductionReceiptLine>();
}

public class ProductionReceiptLine : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid ProductionReceiptId { get; set; }
    public Guid FinishedItemId { get; set; }
    public string BatchNumber { get; set; } = string.Empty;
    public DateTime ManufacturingDate { get; set; } = DateTime.UtcNow;
    public DateTime ExpiryDate { get; set; } = DateTime.UtcNow.AddYears(3);
    public decimal ReceivedQuantity { get; set; }
    public Guid QcLocationId { get; set; }
    public Guid? PutawayLocationId { get; set; }
    public bool QcApproved { get; set; }
}
