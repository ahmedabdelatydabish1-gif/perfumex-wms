using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Returns;

public class BatchRecall : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public string RecallCode { get; set; } = string.Empty;
    public Guid TargetItemId { get; set; }
    public string TargetBatchNumber { get; set; } = string.Empty;
    public string Reason { get; set; } = "Contamination"; // Safety, PackagingLeak, FragranceAllergen, Regulatory
    public string SeverityLevel { get; set; } = "Critical"; // Critical, High, Moderate
    public string Status { get; set; } = "Initiated"; // Initiated, Quarantined, Notified, ClosingReview, Closed
    public DateTime InitiatedAt { get; set; } = DateTime.UtcNow;
    public decimal TotalAffectedStock { get; set; }
    public decimal TotalRecoveredStock { get; set; }
    public decimal CompletionPercentage { get; set; }
    public ICollection<RecallAffectedLot> AffectedLots { get; set; } = new List<RecallAffectedLot>();
    public ICollection<RecallNotification> Notifications { get; set; } = new List<RecallNotification>();
}

public class RecallAffectedLot : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid BatchRecallId { get; set; }
    public Guid WarehouseId { get; set; }
    public Guid LocationId { get; set; }
    public decimal CurrentBalance { get; set; }
    public bool IsBlocked { get; set; } = true;
    public Guid? QuarantineTaskId { get; set; }
}

public class RecallNotification : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid BatchRecallId { get; set; }
    public Guid RecipientCustomerId { get; set; }
    public string ContactEmail { get; set; } = string.Empty;
    public string NotificationChannel { get; set; } = "EmailAndEDI";
    public string Status { get; set; } = "Sent"; // Sent, Acknowledged, ReturnedPartially, Completed
    public decimal ShippedToCustomerQuantity { get; set; }
    public decimal ReturnedQuantity { get; set; }
}
