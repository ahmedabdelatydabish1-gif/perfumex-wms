using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Documents;
using PerfumexWms.Domain.Documents;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class DocumentService : IDocumentService
{
    private readonly AppDbContext _db;

    public DocumentService(AppDbContext db) => _db = db;

    public async Task<Document> RegisterDocumentAsync(RegisterDocumentDto dto, CancellationToken ct = default)
    {
        var doc = new Document
        {
            Title = dto.Title,
            DocumentType = dto.DocumentType,
            FileExtension = dto.FileExtension,
            FileSizeBytes = dto.FileSizeBytes,
            StoragePath = dto.StoragePath,
            ContentType = dto.ContentType,
            ExpiryDate = dto.ExpiryDate,
            AccessScope = dto.AccessScope,
            OwnerId = dto.OwnerId
        };

        doc.Versions.Add(new DocumentVersion
        {
            DocumentId = doc.Id,
            VersionNumber = 1,
            StoragePath = dto.StoragePath,
            FileSizeBytes = dto.FileSizeBytes,
            Checksum = Guid.NewGuid().ToString("N")
        });

        _db.Set<Document>().Add(doc);
        await _db.SaveChangesAsync(ct);
        return doc;
    }

    public async Task<DocumentVersion> AddDocumentVersionAsync(Guid documentId, string storagePath, long fileSizeBytes, string checksum, CancellationToken ct = default)
    {
        var doc = await _db.Set<Document>().Include(d => d.Versions).FirstOrDefaultAsync(d => d.Id == documentId, ct)
            ?? throw new InvalidOperationException("Document not found.");

        var version = new DocumentVersion
        {
            DocumentId = doc.Id,
            VersionNumber = doc.Versions.Count + 1,
            StoragePath = storagePath,
            FileSizeBytes = fileSizeBytes,
            Checksum = checksum
        };

        doc.StoragePath = storagePath;
        doc.FileSizeBytes = fileSizeBytes;
        doc.Versions.Add(version);

        await _db.SaveChangesAsync(ct);
        return version;
    }

    public async Task<Document?> GetDocumentAsync(Guid id, CancellationToken ct = default) =>
        await _db.Set<Document>().Include(d => d.Versions).FirstOrDefaultAsync(d => d.Id == id, ct);

    public async Task<List<Document>> ListDocumentsAsync(string? documentType, CancellationToken ct = default)
    {
        var q = _db.Set<Document>().Include(d => d.Versions).AsQueryable();
        if (!string.IsNullOrWhiteSpace(documentType))
            q = q.Where(d => d.DocumentType == documentType);
        return await q.ToListAsync(ct);
    }
}
