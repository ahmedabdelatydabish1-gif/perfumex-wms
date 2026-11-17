namespace PerfumexWms.Application.Documents;

public record RegisterDocumentDto(
    string Title,
    string DocumentType,
    string FileExtension,
    long FileSizeBytes,
    string StoragePath,
    string ContentType,
    DateTime? ExpiryDate,
    string AccessScope,
    Guid? OwnerId
);
