using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Localization;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// The quality decision on a received batch (tasks20 T133, F12). Every unit of the batch still under inspection moves to
/// Available (release) or Rejected (reject) through the stock ledger, and the batch keeps who decided, when and why.
/// Works for supplier and production receipts alike (v1 could release only through a GRN inspection).
/// </summary>
public sealed class BatchQualityService(AppDbContext db, IStockPostingService posting, ICurrentUser user) : IBatchQualityService
{
    public async Task<BatchQualityDecisionDto> DecideAsync(Guid batchId, BatchQualityDecisionRequest request, CancellationToken ct = default)
    {
        var release = (request.Decision ?? "").Trim().ToLowerInvariant() switch
        {
            "release" => true,
            "reject" => false,
            _ => throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("decision", "invalid", MessageKeys.InvalidValue)]),
        };
        if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length < 5)
            throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("reason", "required", MessageKeys.Required)]);
        var batch = await db.Batches.FirstOrDefaultAsync(b => b.Id == batchId, ct) ?? throw new NotFoundException("Batch", batchId);
        if (release && batch.Status == "Recalled")
            throw new AppException("batch_recalled", MessageKeys.BatchRecalled, 409);

        var underInspection = await db.StockStatuses.AsNoTracking().FirstOrDefaultAsync(s => s.Code == StockStatus.UnderInspection, ct)
            ?? throw new AppException("stock_status_missing", "Stock status UnderInspection is not configured.", 500);
        var target = await db.StockStatuses.AsNoTracking().FirstOrDefaultAsync(s => s.Code == (release ? StockStatus.Available : StockStatus.Rejected), ct)
            ?? throw new AppException("stock_status_missing", "The target stock status is not configured.", 500);
        var held = await db.StockBalances.AsNoTracking()
            .Where(b => b.BatchId == batch.Id && b.StockStatusId == underInspection.Id && b.Quantity > 0)
            .ToListAsync(ct);
        if (held.Count == 0)
            throw new AppException("nothing_under_inspection", MessageKeys.NothingUnderInspection, 409);

        await posting.PostTransactionAsync(new PostStockRequest(
            TransactionNumber: $"QD-{Guid.NewGuid():N}"[..16].ToUpperInvariant(), TransactionType: "StatusChange", DocumentType: "QualityDecision",
            DocumentRef: batch.Number, Reason: $"Quality {(release ? "release" : "rejection")}: {request.Reason.Trim()}",
            Items: held.Select(b => new PostStockItemRequest(b.ItemId, b.Quantity, b.UomId, ProductVariantId: b.ProductVariantId, BatchId: b.BatchId,
                FromWarehouseId: b.WarehouseId, ToWarehouseId: b.WarehouseId, FromLocationId: b.LocationId, ToLocationId: b.LocationId,
                FromStockStatusId: underInspection.Id, ToStockStatusId: target.Id, TransactionType: "StatusChange")).ToList()), ct);

        var who = user.Username ?? user.UserId;
        batch.RecordQualityDecision(release, who, request.Reason);
        await db.SaveChangesAsync(ct);
        return new BatchQualityDecisionDto(batch.Id, batch.Number, batch.QcStatus, who, batch.QualityDecisionAt!.Value, batch.QualityDecisionReason!,
            held.Sum(b => b.Quantity), target.Code);
    }
}
