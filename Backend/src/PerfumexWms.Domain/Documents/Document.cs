using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Documents;

public class Document : BaseEntity
{
    public string Title { get; set; } = string.Empty;
    public string DocumentType { get; set; } = string.Empty; // SDS, ProofOfDelivery, DamageEvidence, Customs, License
    public string FileExtension { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public string StoragePath { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public DateTime? ExpiryDate { get; set; }
    public string AccessScope { get; set; } = "Public"; // Public, Restricted, Confidential
    public Guid? OwnerId { get; set; }
    public ICollection<DocumentVersion> Versions { get; set; } = new List<DocumentVersion>();
}

public class DocumentVersion : BaseEntity
{
    public Guid DocumentId { get; set; }
    public int VersionNumber { get; set; } = 1;
    public string StoragePath { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public string Checksum { get; set; } = string.Empty;
    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
}
