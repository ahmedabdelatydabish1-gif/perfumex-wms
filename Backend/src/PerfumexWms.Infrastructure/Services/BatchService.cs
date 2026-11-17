using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class BatchService(AppDbContext db) : IBatchService
{
    public async Task<BatchDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var b = await db.Batches
            .Include(x => x.Item)
            .Include(x => x.Brand)
            .Include(x => x.Supplier)
            .Include(x => x.Manufacturer)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new AppException("batch_not_found", $"Batch {id} not found.", 404);

        return ToDto(b);
    }

    public async Task<BatchDto> CreateAsync(CreateBatchRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (string.IsNullOrWhiteSpace(request.Number))
            throw new AppException("batch_number_required", "Batch number is required.", 400);

        var item = await db.Items.Include(i => i.TrackingMethod).FirstOrDefaultAsync(i => i.Id == request.ItemId, cancellationToken)
            ?? throw new AppException("item_not_found", "Item not found.", 404);

        // P7-19 Rule: Check if batch or expiry is required per tracking method
        if (item.TrackingMethod != null)
        {
            if (item.TrackingMethod.RequiresBatch && string.IsNullOrWhiteSpace(request.Number))
                throw new AppException("batch_required", $"Tracking method for {item.Sku} requires a valid batch number.", 400);

            if (item.TrackingMethod.RequiresExpiryDate && !request.ExpiryDate.HasValue)
                throw new AppException("expiry_required", $"Tracking method for {item.Sku} requires an expiry date.", 400);
        }

        if (await db.Batches.AnyAsync(b => b.ItemId == request.ItemId && b.Number == request.Number.Trim(), cancellationToken))
            throw new AppException("batch_exists", $"Batch {request.Number} already exists for this item.", 409);

        var batch = new Batch(
            request.Number,
            request.ItemId,
            request.BrandId ?? item.BrandId,
            request.SupplierId,
            request.ManufacturerId ?? item.ManufacturerId,
            request.SupplierBatchCode,
            request.InternalBatchCode,
            request.ManufacturingDate,
            request.ExpiryDate,
            request.ReceivingDate,
            request.QcStatus,
            request.Status,
            request.Notes);

        db.Batches.Add(batch);
        await db.SaveChangesAsync(cancellationToken);

        return await GetByIdAsync(batch.Id, cancellationToken);
    }

    public async Task<BatchDto> UpdateAsync(Guid id, UpdateBatchRequest request, CancellationToken cancellationToken = default)
    {
        var batch = await db.Batches.FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new AppException("batch_not_found", $"Batch {id} not found.", 404);

        batch.UpdateDetails(
            request.SupplierBatchCode,
            request.InternalBatchCode,
            request.ManufacturingDate,
            request.ExpiryDate,
            request.Notes);

        if (!string.IsNullOrWhiteSpace(request.QcStatus))
            batch.UpdateQcStatus(request.QcStatus);

        if (!string.IsNullOrWhiteSpace(request.Status))
            batch.SetStatus(request.Status);

        await db.SaveChangesAsync(cancellationToken);
        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<IReadOnlyList<BatchDto>> GetBatchesForItemAsync(Guid itemId, CancellationToken cancellationToken = default)
    {
        var batches = await db.Batches
            .Include(x => x.Item)
            .Include(x => x.Brand)
            .Include(x => x.Supplier)
            .Include(x => x.Manufacturer)
            .Where(b => b.ItemId == itemId)
            .OrderByDescending(b => b.ExpiryDate)
            .ToListAsync(cancellationToken);

        return batches.Select(ToDto).ToList();
    }

    // P7-25 Batch traceability query (receipt -> movements -> packaging -> customers)
    public async Task<BatchTraceabilityDto> GetTraceabilityAsync(Guid batchId, CancellationToken cancellationToken = default)
    {
        var batch = await GetByIdAsync(batchId, cancellationToken);

        var ledgerEntries = await db.StockLedgers
            .Include(l => l.Warehouse)
            .Include(l => l.Location)
            .Where(l => l.BatchId == batchId)
            .OrderBy(l => l.Timestamp)
            .ToListAsync(cancellationToken);

        decimal totalReceived = ledgerEntries.Where(l => l.QuantityDelta > 0 && l.TransactionType.Contains("Receipt", StringComparison.OrdinalIgnoreCase)).Sum(l => l.QuantityDelta);
        decimal totalOnHand = ledgerEntries.Sum(l => l.QuantityDelta);
        decimal totalDispatched = ledgerEntries.Where(l => l.QuantityDelta < 0 && (l.TransactionType.Contains("Issue", StringComparison.OrdinalIgnoreCase) || l.TransactionType.Contains("Pick", StringComparison.OrdinalIgnoreCase))).Sum(l => Math.Abs(l.QuantityDelta));

        var timeline = new List<BatchTraceabilityNodeDto>();

        foreach (var entry in ledgerEntries)
        {
            string stage = entry.TransactionType switch
            {
                var t when t.Contains("Receipt", StringComparison.OrdinalIgnoreCase) => "Receipt",
                var t when t.Contains("Transfer", StringComparison.OrdinalIgnoreCase) || t.Contains("Relocation", StringComparison.OrdinalIgnoreCase) => "Movement",
                var t when t.Contains("Issue", StringComparison.OrdinalIgnoreCase) || t.Contains("Pick", StringComparison.OrdinalIgnoreCase) => "OrderDispatch",
                _ => "Adjustment"
            };

            timeline.Add(new BatchTraceabilityNodeDto(
                stage,
                entry.Timestamp,
                entry.DocumentRef,
                $"{entry.Warehouse?.Name} / {entry.Location?.Barcode}",
                entry.QuantityDelta,
                $"Balance: {entry.BalanceBefore} -> {entry.BalanceAfter} ({entry.TransactionType})",
                entry.UserId));
        }

        return new BatchTraceabilityDto(batch, totalReceived, Math.Max(0, totalOnHand), totalDispatched, timeline);
    }

    private static BatchDto ToDto(Batch b) => new(
        b.Id,
        b.Number,
        b.ItemId,
        b.Item?.Sku ?? string.Empty,
        b.Item?.NameEn ?? string.Empty,
        b.BrandId,
        b.Brand?.Name,
        b.SupplierId,
        b.Supplier?.Name,
        b.ManufacturerId,
        b.Manufacturer?.Name,
        b.SupplierBatchCode,
        b.InternalBatchCode,
        b.ManufacturingDate,
        b.ExpiryDate,
        b.ReceivingDate,
        b.QcStatus,
        b.Status,
        b.IsExpired,
        b.Notes);
}
