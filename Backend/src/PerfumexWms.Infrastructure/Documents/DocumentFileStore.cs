using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using PerfumexWms.Application.Ai;
using PerfumexWms.Domain.Documents;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Documents;

/// <summary>
/// Files of uploaded documents (tasks20 T114). They live under <c>Documents:StorageRoot</c> (default <c>App_Data/documents</c>
/// beside the API), never under wwwroot, so they are not served to anyone; a document row keeps the relative path and a SHA-256.
/// </summary>
public sealed class DocumentFileStore(AppDbContext db, IHostEnvironment env, IConfiguration configuration) : IDocumentFileStore
{
    private string Root => Path.GetFullPath(configuration["Documents:StorageRoot"] is { Length: > 0 } configured
        ? configured
        : Path.Combine(env.ContentRootPath, "App_Data", "documents"));

    public async Task<StoredDocumentFile> SaveAsync(Stream content, string fileName, string contentType, string documentType, Guid? ownerId, CancellationToken ct = default)
    {
        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        var relative = Path.Combine(DateTime.UtcNow.ToString("yyyy"), DateTime.UtcNow.ToString("MM"), $"{Guid.NewGuid():N}{extension}");
        var physical = Path.Combine(Root, relative);
        Directory.CreateDirectory(Path.GetDirectoryName(physical)!);

        string checksum;
        long size;
        await using (var file = File.Create(physical))
        {
            using var sha = SHA256.Create();
            await using var hashing = new CryptoStream(file, sha, CryptoStreamMode.Write);
            await content.CopyToAsync(hashing, ct);
            await hashing.FlushFinalBlockAsync(ct);
            checksum = Convert.ToHexString(sha.Hash!).ToLowerInvariant();
            size = file.Length;
        }

        var document = new Document
        {
            Title = Path.GetFileName(fileName),
            DocumentType = documentType,
            FileExtension = extension,
            FileSizeBytes = size,
            StoragePath = relative.Replace('\\', '/'),
            ContentType = contentType,
            AccessScope = "Restricted",
            OwnerId = ownerId,
        };
        document.Versions.Add(new DocumentVersion { DocumentId = document.Id, VersionNumber = 1, StoragePath = document.StoragePath, FileSizeBytes = size, Checksum = checksum });
        db.Set<Document>().Add(document);
        await db.SaveChangesAsync(ct);
        return new StoredDocumentFile(document.Id, document.Title, documentType, contentType, size, checksum);
    }

    public async Task<DocumentFileContent?> ReadAsync(Guid documentId, CancellationToken ct = default)
    {
        var document = await db.Set<Document>().AsNoTracking().FirstOrDefaultAsync(d => d.Id == documentId, ct);
        if (document is null || string.IsNullOrWhiteSpace(document.StoragePath)) return null;
        var physical = Path.GetFullPath(Path.Combine(Root, document.StoragePath));
        // v1 rows hold any path a client sent: read only files inside the store.
        if (!physical.StartsWith(Root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) || !File.Exists(physical)) return null;
        return new DocumentFileContent(document.Id, document.Title, document.ContentType, await File.ReadAllBytesAsync(physical, ct), document.OwnerId);
    }
}
