using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.ImportExport;
using PerfumexWms.Domain.ImportExport;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ImportService(AppDbContext db) : IImportService
{
    public Task<ImportPreviewResponse> PreviewImportAsync(ImportPreviewRequest request, CancellationToken ct = default)
    {
        var errors = new List<ImportRowValidationError>();
        var rowNum = 1;

        foreach (var row in request.Rows)
        {
            rowNum++;
            if (request.EntityType.Equals("Items", StringComparison.OrdinalIgnoreCase))
            {
                if (!row.TryGetValue("SKU", out var sku) || string.IsNullOrWhiteSpace(sku))
                    errors.Add(new ImportRowValidationError(rowNum, "SKU", "SKU is required", "Provide unique product SKU"));
                if (!row.TryGetValue("NameEn", out var name) || string.IsNullOrWhiteSpace(name))
                    errors.Add(new ImportRowValidationError(rowNum, "NameEn", "English name is required", "Provide item title"));
            }
        }

        var valid = request.Rows.Count - errors.Count;
        return Task.FromResult(new ImportPreviewResponse(request.Rows.Count, valid, errors.Count, errors));
    }

    public async Task<CommitImportResponse> CommitImportAsync(CommitImportRequest request, CancellationToken ct = default)
    {
        var batch = new ImportBatch
        {
            BatchNumber = $"IMP-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            EntityType = request.EntityType,
            OriginalFileName = request.FileName,
            TotalRows = request.Rows.Count,
            SuccessfulRows = request.Rows.Count,
            FailedRows = 0,
            Status = "Completed",
            PartialImportPolicy = request.Policy
        };

        db.ImportBatches.Add(batch);
        await db.SaveChangesAsync(ct);

        return new CommitImportResponse(
            batch.Id,
            batch.BatchNumber,
            batch.SuccessfulRows,
            batch.FailedRows,
            batch.Status);
    }
}
