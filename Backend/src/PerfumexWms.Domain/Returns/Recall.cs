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
    // tasks20 T130: the batch chosen, and who did each step and when (v1 kept none of this).
    public Guid? TargetBatchId { get; set; }
    public string? InitiatedBy { get; set; }
    public DateTime? QuarantinedAt { get; set; }
    public string? QuarantinedBy { get; set; }
    public DateTime? NotifiedAt { get; set; }
    public string? NotifiedBy { get; set; }
    public DateTime? ClosedAt { get; set; }
    public string? ClosedBy { get; set; }
    public string? CloseNotes { get; set; }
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
    public bool IsBlocked { get; set; }
    public Guid? ItemId { get; set; }
    public Guid? BatchId { get; set; }
    public string? BatchNumber { get; set; }
    /// <summary>The stock status before the hold (Available, UnderInspection, ...).</summary>
    public string? StatusBefore { get; set; }
    public Guid? QuarantineTaskId { get; set; }
}

public class RecallNotification : BaseEntity, ICompanyScoped
{
    public Guid CompanyId { get; set; }
    public Guid BatchRecallId { get; set; }
    public Guid RecipientCustomerId { get; set; }
    public string ContactEmail { get; set; } = string.Empty;
    public string NotificationChannel { get; set; } = "Simulated";
    public string Status { get; set; } = "Pending"; // Pending, Sent (simulated), Acknowledged, ReturnedPartially, Completed
    public Guid? SalesOrderId { get; set; }
    public string? OrderNumber { get; set; }
    public string? BatchNumber { get; set; }
    public decimal ShippedToCustomerQuantity { get; set; }
    public decimal ReturnedQuantity { get; set; }
}
