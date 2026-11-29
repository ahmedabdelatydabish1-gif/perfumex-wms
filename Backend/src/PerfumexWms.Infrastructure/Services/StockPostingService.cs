using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class StockPostingService(
    AppDbContext db,
    ICurrentUser currentUser,
    IUomConversionService uomConversion) : IStockPostingService
{
    private static readonly HashSet<string> NonAvailableStatusCodes =
    [
        StockStatus.Quarantined,
        StockStatus.Rejected,
        StockStatus.Damaged,
        StockStatus.Expired,
        StockStatus.Blocked,
        StockStatus.UnderInspection
    ];

    public Task<StockPostingResultDto> PostTransactionAsync(PostStockTransactionRequest request, CancellationToken cancellationToken = default) =>
        PostTransactionAsync((PostStockRequest)request, cancellationToken);

    public async Task<StockPostingResultDto> PostTransactionAsync(PostStockRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (string.IsNullOrWhiteSpace(request.TransactionNumber))
            throw new AppException("transaction_number_required", "Transaction number is required.", 400);

        // P7-07 Idempotency: same transaction number never posts twice
        var existingTx = await db.StockTransactions
            .AsNoTracking()
            .Include(t => t.Movements)
            .Include(t => t.LedgerEntries)
            .FirstOrDefaultAsync(t => t.TransactionNumber == request.TransactionNumber.Trim(), cancellationToken);

        if (existingTx != null)
        {
            return new StockPostingResultDto(
                existingTx.Id,
                existingTx.TransactionNumber,
                existingTx.Status,
                existingTx.Movements.Count,
                existingTx.LedgerEntries.Count,
                existingTx.TransactionDate,
                "Transaction already posted (idempotent response).");
        }

        if (request.Items == null || request.Items.Count == 0)
            throw new AppException("items_required", "Posting request must contain at least one item.", 400);

        var strategy = db.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

            var transaction = new StockTransaction(
                request.TransactionNumber,
                request.TransactionType,
                request.DocumentType,
                request.DocumentRef,
                DateTime.UtcNow,
                status: "Posted",
                reason: request.Reason,
                approvalRef: request.ApprovalRef,
                userId: currentUser.UserId,
                notes: request.Notes);

            db.StockTransactions.Add(transaction);

            // Fetch available stock status lookup
            var availableStatus = await db.StockStatuses.FirstOrDefaultAsync(s => s.Code == StockStatus.Available, cancellationToken)
                ?? throw new AppException("stock_status_missing", "Default Available stock status not configured.", 500);

            var defaultUom = await db.Uoms.FirstOrDefaultAsync(cancellationToken)
                ?? throw new AppException("uom_missing", "No units of measure configured in system.", 500);

            int movementCount = 0;
            int ledgerCount = 0;

            foreach (var itemReq in request.Items)
            {
                var item = await db.Items.Include(i => i.TrackingMethod).FirstOrDefaultAsync(i => i.Id == itemReq.ItemId, cancellationToken)
                    ?? throw new AppException("item_not_found", $"Item {itemReq.ItemId} not found.", 404);

                // Batch tracking on every movement (tasks20 T128, F26): an item tracked by batch (BATCH, BATCH_EXPIRY,
                // BATCH_SERIAL) moves only with a batch of that item, so every ledger row of it names the batch.
                if (item.TrackingMethod?.Code?.StartsWith("BATCH", StringComparison.OrdinalIgnoreCase) == true)
                {
                    if (itemReq.BatchId is not { } batchId || batchId == Guid.Empty)
                        throw new AppException("batch_required", MessageKeys.BatchRequired, 400, [new FieldError("batchId", "required", MessageKeys.BatchRequired)]);
                    if (!await db.Batches.AnyAsync(b => b.Id == batchId && b.ItemId == item.Id, cancellationToken))
                        throw new AppException("batch_wrong_item", MessageKeys.BatchWrongItem, 400, [new FieldError("batchId", "invalid", MessageKeys.BatchWrongItem)]);
                }

                // Check negative stock policy
                var targetWarehouseId = itemReq.ToWarehouseId ?? itemReq.FromWarehouseId
                    ?? throw new AppException("warehouse_required", "Warehouse is required for stock posting.", 400);

                var policy = await db.StockPolicySettings.AsNoTracking()
                    .FirstOrDefaultAsync(p => p.WarehouseId == targetWarehouseId || p.WarehouseId == null, cancellationToken);

                bool allowNegative = (policy?.AllowNegativeStock ?? false) || request.AllowNegativeStockOverride;

                // Validate serial if item requires serial tracking
                Serial? serialEntity = null;
                if (!string.IsNullOrWhiteSpace(itemReq.SerialNumber))
                {
                    serialEntity = await db.Serials.FirstOrDefaultAsync(s => s.ItemId == item.Id && s.Number == itemReq.SerialNumber.Trim(), cancellationToken);
                    if (serialEntity == null && itemReq.TransactionType == "Receipt")
                    {
                        serialEntity = new Serial(
                            itemReq.SerialNumber,
                            item.Id,
                            itemReq.BatchId,
                            request.DocumentRef,
                            itemReq.ToWarehouseId,
                            itemReq.ToLocationId,
                            "Available",
                            itemReq.ProductVariantId);
                        db.Serials.Add(serialEntity);
                    }
                }

                var movement = new StockMovement(
                    transaction.Id,
                    request.TransactionType,
                    item.Id,
                    itemReq.Quantity,
                    itemReq.UomId != Guid.Empty ? itemReq.UomId : defaultUom.Id,
                    request.DocumentRef,
                    item.BrandId,
                    itemReq.ProductVariantId,
                    itemReq.BatchId,
                    serialEntity?.Id ?? itemReq.SerialId,
                    itemReq.PackagingUnit,
                    itemReq.FromWarehouseId,
                    itemReq.ToWarehouseId,
                    itemReq.FromLocationId,
                    itemReq.ToLocationId,
                    itemReq.FromStockStatusId,
                    itemReq.ToStockStatusId ?? availableStatus.Id,
                    itemReq.FromProductConditionId,
                    itemReq.ToProductConditionId,
                    currentUser.UserId,
                    DateTime.UtcNow,
                    itemReq.Reason ?? request.Reason,
                    request.ApprovalRef,
                    request.Notes);

                transaction.AddMovement(movement);
                db.StockMovements.Add(movement);
                movementCount++;

                // Deduct from Source Balance if applicable (Issue, Transfer, Relocation, StatusChange)
                if (itemReq.FromWarehouseId.HasValue && itemReq.FromLocationId.HasValue)
                {
                    var fromStatusId = itemReq.FromStockStatusId ?? availableStatus.Id;
                    var fromBalance = await db.StockBalances
                        .FirstOrDefaultAsync(b =>
                            b.WarehouseId == itemReq.FromWarehouseId.Value &&
                            b.LocationId == itemReq.FromLocationId.Value &&
                            b.ItemId == item.Id &&
                            b.ProductVariantId == itemReq.ProductVariantId &&
                            b.BatchId == itemReq.BatchId &&
                            b.SerialId == (serialEntity != null ? serialEntity.Id : itemReq.SerialId) &&
                            b.StockStatusId == fromStatusId, cancellationToken);

                    decimal currentQty = fromBalance?.Quantity ?? 0;
                    if (!allowNegative && (currentQty - itemReq.Quantity) < 0)
                    {
                        throw new AppException("negative_stock_disallowed",
                            $"Insufficient stock for item {item.Sku} at location {itemReq.FromLocationId}. Current balance: {currentQty}, Requested: {itemReq.Quantity}. Negative stock is disallowed.", 400);
                    }

                    if (fromBalance == null)
                    {
                        fromBalance = new StockBalance(
                            itemReq.FromWarehouseId.Value,
                            itemReq.FromLocationId.Value,
                            item.Id,
                            fromStatusId,
                            itemReq.UomId != Guid.Empty ? itemReq.UomId : defaultUom.Id,
                            quantity: 0,
                            productVariantId: itemReq.ProductVariantId,
                            batchId: itemReq.BatchId,
                            serialId: serialEntity?.Id ?? itemReq.SerialId,
                            productConditionId: itemReq.FromProductConditionId);
                        db.StockBalances.Add(fromBalance);
                    }

                    decimal before = fromBalance.Quantity;
                    fromBalance.AdjustQuantity(-itemReq.Quantity);
                    decimal after = fromBalance.Quantity;

                    var ledgerOut = new StockLedger(
                        transaction.Id,
                        request.TransactionType,
                        itemReq.FromWarehouseId.Value,
                        itemReq.FromLocationId.Value,
                        item.Id,
                        fromStatusId,
                        itemReq.UomId != Guid.Empty ? itemReq.UomId : defaultUom.Id,
                        -itemReq.Quantity,
                        before,
                        after,
                        movement.Id,
                        request.DocumentRef,
                        item.BrandId,
                        itemReq.ProductVariantId,
                        itemReq.BatchId,
                        serialEntity?.Id ?? itemReq.SerialId,
                        itemReq.FromProductConditionId,
                        itemReq.PackagingUnit,
                        currentUser.UserId,
                        DateTime.UtcNow,
                        itemReq.Reason ?? request.Reason,
                        request.ApprovalRef);

                    transaction.AddLedgerEntry(ledgerOut);
                    db.StockLedgers.Add(ledgerOut);
                    ledgerCount++;
                }

                // Add to Destination Balance if applicable (Receipt, Transfer, Relocation, StatusChange)
                if (itemReq.ToWarehouseId.HasValue && itemReq.ToLocationId.HasValue)
                {
                    var toStatusId = itemReq.ToStockStatusId ?? availableStatus.Id;
                    var toBalance = await db.StockBalances
                        .FirstOrDefaultAsync(b =>
                            b.WarehouseId == itemReq.ToWarehouseId.Value &&
                            b.LocationId == itemReq.ToLocationId.Value &&
                            b.ItemId == item.Id &&
                            b.ProductVariantId == itemReq.ProductVariantId &&
                            b.BatchId == itemReq.BatchId &&
                            b.SerialId == (serialEntity != null ? serialEntity.Id : itemReq.SerialId) &&
                            b.StockStatusId == toStatusId, cancellationToken);

                    if (toBalance == null)
                    {
                        toBalance = new StockBalance(
                            itemReq.ToWarehouseId.Value,
                            itemReq.ToLocationId.Value,
                            item.Id,
                            toStatusId,
                            itemReq.UomId != Guid.Empty ? itemReq.UomId : defaultUom.Id,
                            quantity: 0,
                            productVariantId: itemReq.ProductVariantId,
                            batchId: itemReq.BatchId,
                            serialId: serialEntity?.Id ?? itemReq.SerialId,
                            productConditionId: itemReq.ToProductConditionId);
                        db.StockBalances.Add(toBalance);
                    }

                    decimal before = toBalance.Quantity;
                    toBalance.AdjustQuantity(itemReq.Quantity);
                    decimal after = toBalance.Quantity;

                    var ledgerIn = new StockLedger(
                        transaction.Id,
                        request.TransactionType,
                        itemReq.ToWarehouseId.Value,
                        itemReq.ToLocationId.Value,
                        item.Id,
                        toStatusId,
                        itemReq.UomId != Guid.Empty ? itemReq.UomId : defaultUom.Id,
                        itemReq.Quantity,
                        before,
                        after,
                        movement.Id,
                        request.DocumentRef,
                        item.BrandId,
                        itemReq.ProductVariantId,
                        itemReq.BatchId,
                        serialEntity?.Id ?? itemReq.SerialId,
                        itemReq.ToProductConditionId,
                        itemReq.PackagingUnit,
                        currentUser.UserId,
                        DateTime.UtcNow,
                        itemReq.Reason ?? request.Reason,
                        request.ApprovalRef);

                    transaction.AddLedgerEntry(ledgerIn);
                    db.StockLedgers.Add(ledgerIn);
                    ledgerCount++;
                }

                // Update Serial location/status if present
                if (serialEntity != null && itemReq.ToWarehouseId.HasValue && itemReq.ToLocationId.HasValue)
                {
                    serialEntity.UpdateLocation(itemReq.ToWarehouseId, itemReq.ToLocationId);
                }
            }

            try
            {
                await db.SaveChangesAsync(cancellationToken);
                await tx.CommitAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException)
            {
                await tx.RollbackAsync(cancellationToken);
                // P7-08 Concurrency control: clear and actionable message
                throw new AppException("stock_concurrency_conflict",
                    "Stock balance was modified by another transaction. Please refresh your view and retry posting.", 409);
            }

            return new StockPostingResultDto(
                transaction.Id,
                transaction.TransactionNumber,
                transaction.Status,
                movementCount,
                ledgerCount,
                transaction.TransactionDate,
                "Stock transaction posted successfully.");
        });
    }

    public async Task<StockPostingResultDto> ReverseTransactionAsync(Guid transactionId, ReverseTransactionRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (string.IsNullOrWhiteSpace(request.Reason))
            throw new AppException("reason_required", "Reversal reason is mandatory.", 400);

        var originalTx = await db.StockTransactions
            .Include(t => t.LedgerEntries)
            .Include(t => t.Movements)
            .FirstOrDefaultAsync(t => t.Id == transactionId, cancellationToken)
            ?? throw new AppException("transaction_not_found", "Transaction not found.", 404);

        if (originalTx.Status == "Reversed")
            throw new AppException("already_reversed", "Transaction has already been reversed.", 400);

        var strategy = db.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

            var reversalTxNumber = $"REV-{originalTx.TransactionNumber}-{DateTime.UtcNow:yyyyMMddHHmmss}";
            var reversalTx = new StockTransaction(
                reversalTxNumber,
                $"Reversal-{originalTx.Type}",
                originalTx.DocumentType,
                originalTx.DocumentRef,
                DateTime.UtcNow,
                "Posted",
                request.Reason,
                request.ApprovalRef,
                currentUser.UserId,
                $"Reversal of {originalTx.TransactionNumber}. {request.Notes}");

            db.StockTransactions.Add(reversalTx);

            int count = 0;
            foreach (var origLedger in originalTx.LedgerEntries)
            {
                var balance = await db.StockBalances.FirstOrDefaultAsync(b =>
                    b.WarehouseId == origLedger.WarehouseId &&
                    b.LocationId == origLedger.LocationId &&
                    b.ItemId == origLedger.ItemId &&
                    b.ProductVariantId == origLedger.ProductVariantId &&
                    b.BatchId == origLedger.BatchId &&
                    b.SerialId == origLedger.SerialId &&
                    b.StockStatusId == origLedger.StockStatusId, cancellationToken);

                if (balance == null)
                {
                    balance = new StockBalance(
                        origLedger.WarehouseId,
                        origLedger.LocationId,
                        origLedger.ItemId,
                        origLedger.StockStatusId,
                        origLedger.UomId,
                        quantity: 0,
                        productVariantId: origLedger.ProductVariantId,
                        batchId: origLedger.BatchId,
                        serialId: origLedger.SerialId,
                        productConditionId: origLedger.ProductConditionId);
                    db.StockBalances.Add(balance);
                }

                decimal delta = -origLedger.QuantityDelta;
                decimal before = balance.Quantity;
                balance.AdjustQuantity(delta);
                decimal after = balance.Quantity;

                var compensatoryLedger = new StockLedger(
                    reversalTx.Id,
                    $"Reversal-{origLedger.TransactionType}",
                    origLedger.WarehouseId,
                    origLedger.LocationId,
                    origLedger.ItemId,
                    origLedger.StockStatusId,
                    origLedger.UomId,
                    delta,
                    before,
                    after,
                    movementId: null,
                    documentRef: originalTx.TransactionNumber,
                    brandId: origLedger.BrandId,
                    productVariantId: origLedger.ProductVariantId,
                    batchId: origLedger.BatchId,
                    serialId: origLedger.SerialId,
                    productConditionId: origLedger.ProductConditionId,
                    packagingUnit: origLedger.PackagingUnit,
                    userId: currentUser.UserId,
                    timestamp: DateTime.UtcNow,
                    reason: request.Reason,
                    approvalRef: request.ApprovalRef,
                    isReversal: true,
                    reversedLedgerId: origLedger.Id);

                reversalTx.AddLedgerEntry(compensatoryLedger);
                db.StockLedgers.Add(compensatoryLedger);
                count++;
            }

            originalTx.MarkReversed(request.Reason);

            await db.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);

            return new StockPostingResultDto(
                reversalTx.Id,
                reversalTx.TransactionNumber,
                reversalTx.Status,
                0,
                count,
                reversalTx.TransactionDate,
                "Transaction successfully reversed with compensatory ledger entries.");
        });
    }

    // P7-10 & P7-18 Available stock calculation = OnHand - Reserved - NonAvailable
    public async Task<decimal> GetAvailableStockAsync(Guid warehouseId, Guid locationId, Guid itemId, Guid? variantId = null, Guid? batchId = null, CancellationToken cancellationToken = default)
    {
        var balances = await db.StockBalances
            .AsNoTracking()
            .Include(b => b.StockStatus)
            .Where(b => b.WarehouseId == warehouseId && b.LocationId == locationId && b.ItemId == itemId &&
                        (!variantId.HasValue || b.ProductVariantId == variantId) &&
                        (!batchId.HasValue || b.BatchId == batchId))
            .ToListAsync(cancellationToken);

        decimal totalAvailable = 0;
        foreach (var b in balances)
        {
            if (b.StockStatus.IsAvailable && !NonAvailableStatusCodes.Contains(b.StockStatus.Code))
            {
                totalAvailable += b.AvailableQuantity;
            }
        }

        return Math.Max(0, totalAvailable);
    }
}
