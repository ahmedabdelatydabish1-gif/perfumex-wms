using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Quality;

public sealed class AuthenticityReview : BaseEntity
{
    private readonly List<AuthenticityDocument> _documents = [];
    private readonly List<AuthenticityEvidence> _evidences = [];
    private readonly List<AuthenticityInvestigationAction> _actions = [];

    private AuthenticityReview() { }

    public AuthenticityReview(
        string reviewNumber,
        Guid itemId,
        Guid? batchId = null,
        Guid? supplierId = null,
        string? notes = null)
    {
        ReviewNumber = reviewNumber;
        ItemId = itemId;
        BatchId = batchId;
        SupplierId = supplierId;
        Notes = notes;
        WorkflowStatus = "NotReviewed"; // NotReviewed, PendingVerification, VerifiedDocuments, Suspicious, Rejected, UnderInvestigation
    }

    public string ReviewNumber { get; private set; } = null!;
    public Guid ItemId { get; private set; }
    public Guid? BatchId { get; private set; }
    public Guid? SupplierId { get; private set; }
    public string WorkflowStatus { get; private set; } = "NotReviewed";
    public string? ReviewedByUserId { get; private set; }
    public DateTime? ReviewedAt { get; private set; }
    public bool AutoQuarantined { get; private set; }
    public string? DecisionReason { get; private set; }
    public string? Notes { get; private set; }

    public IReadOnlyCollection<AuthenticityDocument> Documents => _documents.AsReadOnly();
    public IReadOnlyCollection<AuthenticityEvidence> Evidences => _evidences.AsReadOnly();
    public IReadOnlyCollection<AuthenticityInvestigationAction> Actions => _actions.AsReadOnly();

    public void AddDocument(string documentType, string documentReference, string documentUrl)
    {
        _documents.Add(new AuthenticityDocument(Id, documentType, documentReference, documentUrl));
    }

    public void AddEvidence(string evidenceType, string description, string? photoUrl = null)
    {
        _evidences.Add(new AuthenticityEvidence(Id, evidenceType, description, photoUrl));
    }

    public void UpdateStatus(string newStatus, string userId, string decisionReason)
    {
        WorkflowStatus = newStatus;
        ReviewedByUserId = userId;
        ReviewedAt = DateTime.UtcNow;
        DecisionReason = decisionReason;

        // P9-14: On Suspicious / Under Investigation: auto-quarantine and block issue
        if (newStatus == "Suspicious" || newStatus == "UnderInvestigation" || newStatus == "Rejected")
        {
            AutoQuarantined = true;
        }
    }
}

public sealed class AuthenticityDocument : BaseEntity
{
    private AuthenticityDocument() { }

    public AuthenticityDocument(Guid reviewId, string documentType, string documentReference, string documentUrl)
    {
        ReviewId = reviewId;
        DocumentType = documentType; // CertificateOfOrigin, BrandAuthorization, LabAnalysis, CommercialInvoice
        DocumentReference = documentReference;
        DocumentUrl = documentUrl;
        Verified = false;
    }

    public Guid ReviewId { get; private set; }
    public string DocumentType { get; private set; } = null!;
    public string DocumentReference { get; private set; } = null!;
    public string DocumentUrl { get; private set; } = null!;
    public bool Verified { get; private set; }

    public void MarkVerified() => Verified = true;
}

public sealed class AuthenticityEvidence : BaseEntity
{
    private AuthenticityEvidence() { }

    public AuthenticityEvidence(Guid reviewId, string evidenceType, string description, string? photoUrl = null)
    {
        ReviewId = reviewId;
        EvidenceType = evidenceType; // Hologram, GlassMolding, AtomizerEngraving, PackagingPrintQuality
        Description = description;
        PhotoUrl = photoUrl;
    }

    public Guid ReviewId { get; private set; }
    public string EvidenceType { get; private set; } = null!;
    public string Description { get; private set; } = null!;
    public string? PhotoUrl { get; private set; }
}

public sealed class AuthenticityInvestigationAction : BaseEntity
{
    private AuthenticityInvestigationAction() { }

    public AuthenticityInvestigationAction(Guid reviewId, string actionDescription, string takenByUserId, string? findings = null)
    {
        ReviewId = reviewId;
        ActionDescription = actionDescription;
        TakenByUserId = takenByUserId;
        Findings = findings;
        Timestamp = DateTime.UtcNow;
    }

    public Guid ReviewId { get; private set; }
    public string ActionDescription { get; private set; } = null!;
    public string TakenByUserId { get; private set; } = null!;
    public string? Findings { get; private set; }
    public DateTime Timestamp { get; private set; }
}
