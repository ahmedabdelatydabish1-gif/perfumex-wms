using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Authenticity, distribution agreement or trademark authorization documents linked to a Brand.
/// </summary>
public sealed class BrandDocument : BaseEntity
{
    private BrandDocument() { }

    public BrandDocument(
        Guid brandId,
        string documentType,
        string title,
        string fileUrl,
        string fileName,
        long fileSize,
        string? documentNumber = null,
        DateTime? issueDate = null,
        DateTime? expiryDate = null,
        string verificationStatus = "NotReviewed",
        string? notes = null)
    {
        BrandId = brandId;
        DocumentType = string.IsNullOrWhiteSpace(documentType) ? "DistributionAgreement" : documentType.Trim();
        Title = string.IsNullOrWhiteSpace(title) ? throw new ArgumentException("Title required", nameof(title)) : title.Trim();
        FileUrl = string.IsNullOrWhiteSpace(fileUrl) ? throw new ArgumentException("FileUrl required", nameof(fileUrl)) : fileUrl.Trim();
        FileName = string.IsNullOrWhiteSpace(fileName) ? "document.pdf" : fileName.Trim();
        FileSize = fileSize;
        DocumentNumber = string.IsNullOrWhiteSpace(documentNumber) ? null : documentNumber.Trim();
        IssueDate = issueDate;
        ExpiryDate = expiryDate;
        VerificationStatus = string.IsNullOrWhiteSpace(verificationStatus) ? "NotReviewed" : verificationStatus.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
    }

    public Guid BrandId { get; private set; }
    public Brand? Brand { get; private set; }
    public string DocumentType { get; private set; } = string.Empty;
    public string Title { get; private set; } = string.Empty;
    public string? DocumentNumber { get; private set; }
    public string FileUrl { get; private set; } = string.Empty;
    public string FileName { get; private set; } = string.Empty;
    public long FileSize { get; private set; }
    public DateTime? IssueDate { get; private set; }
    public DateTime? ExpiryDate { get; private set; }
    public string VerificationStatus { get; private set; } = "NotReviewed";
    public string? VerifiedBy { get; private set; }
    public DateTime? VerifiedAt { get; private set; }
    public string? VerificationNotes { get; private set; }
    public string? Notes { get; private set; }

    public void Verify(string status, string? verifiedBy, string? notes) => SetVerification(status, verifiedBy, notes);
    public void SetVerification(string status, string? verifiedBy, string? notes)
    {
        VerificationStatus = string.IsNullOrWhiteSpace(status) ? "NotReviewed" : status.Trim();
        VerifiedBy = verifiedBy;
        VerifiedAt = DateTime.UtcNow;
        VerificationNotes = notes;
    }
}
