using PerfumexWms.Domain.Documents;

namespace PerfumexWms.Application.Documents;

public interface IDocumentService
{
    Task<Document> RegisterDocumentAsync(RegisterDocumentDto dto, CancellationToken ct = default);
    Task<DocumentVersion> AddDocumentVersionAsync(Guid documentId, string storagePath, long fileSizeBytes, string checksum, CancellationToken ct = default);
    Task<Document?> GetDocumentAsync(Guid id, CancellationToken ct = default);
    Task<List<Document>> ListDocumentsAsync(string? documentType, CancellationToken ct = default);
}
