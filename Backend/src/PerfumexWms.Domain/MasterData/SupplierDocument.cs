using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

public sealed class SupplierDocument : BaseEntity
{
    private SupplierDocument() { }

    public SupplierDocument(
        Guid supplierId,
        string type,
        string documentNumber,
        DateTime? issueDate = null,
        DateTime? expiryDate = null,
        string? attachmentUrl = null,
        string reviewStatus = "Pending",
        string? reviewedBy = null,
        DateTime? reviewedAt = null,
        string? rejectionReason = null,
        int version = 1)
    {
        if (string.IsNullOrWhiteSpace(type)) throw new ArgumentException("Document type is required.", nameof(type));
        if (string.IsNullOrWhiteSpace(documentNumber)) throw new ArgumentException("Document number is required.", nameof(documentNumber));

        SupplierId = supplierId;
        Type = type.Trim();
        DocumentNumber = documentNumber.Trim();
        IssueDate = issueDate;
        ExpiryDate = expiryDate;
        AttachmentUrl = string.IsNullOrWhiteSpace(attachmentUrl) ? null : attachmentUrl.Trim();
        ReviewStatus = string.IsNullOrWhiteSpace(reviewStatus) ? "Pending" : reviewStatus.Trim();
        ReviewedBy = reviewedBy;
        ReviewedAt = reviewedAt;
        RejectionReason = rejectionReason;
        Version = Math.Max(1, version);
        IsActive = true;
    }

    public Guid SupplierId { get; private set; }
    public Supplier? Supplier { get; private set; }
    public string Type { get; private set; } = string.Empty;
    public string DocumentNumber { get; private set; } = string.Empty;
    public DateTime? IssueDate { get; private set; }
    public DateTime? ExpiryDate { get; private set; }
    public string? AttachmentUrl { get; private set; }
    public string ReviewStatus { get; private set; } = "Pending";
    public string? ReviewedBy { get; private set; }
    public DateTime? ReviewedAt { get; private set; }
    public string? RejectionReason { get; private set; }
    public int Version { get; private set; } = 1;
    public bool IsActive { get; private set; } = true;

    public void SubmitForReview()
    {
        ReviewStatus = "Pending";
        ReviewedBy = null;
        ReviewedAt = null;
        RejectionReason = null;
    }

    public void Approve(string reviewer)
    {
        if (string.IsNullOrWhiteSpace(reviewer)) throw new ArgumentException("Reviewer required to approve.", nameof(reviewer));
        ReviewStatus = "Approved";
        ReviewedBy = reviewer.Trim();
        ReviewedAt = DateTime.UtcNow;
        RejectionReason = null;
    }

    public void Reject(string reviewer, string reason)
    {
        if (string.IsNullOrWhiteSpace(reviewer)) throw new ArgumentException("Reviewer required to reject.", nameof(reviewer));
        if (string.IsNullOrWhiteSpace(reason)) throw new ArgumentException("Rejection reason required.", nameof(reason));
        ReviewStatus = "Rejected";
        ReviewedBy = reviewer.Trim();
        ReviewedAt = DateTime.UtcNow;
        RejectionReason = reason.Trim();
    }

    public bool IsExpired(DateTime asOfUtc) => ExpiryDate.HasValue && ExpiryDate.Value < asOfUtc;
    public bool IsExpiringSoon(DateTime asOfUtc, int leadDays) =>
        ExpiryDate.HasValue && ExpiryDate.Value >= asOfUtc && ExpiryDate.Value <= asOfUtc.AddDays(leadDays);
}
