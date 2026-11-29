using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ReplenishmentEngine(
    AppDbContext db,
    ICurrentUser currentUser,
    IStockPostingService stockPosting) : IReplenishmentEngine
{
    // P7-35 Replenishment engine (Min/Max, Fixed Quantity, Demand-Based, Pick-Face, Scheduled, Emergency)
    public async Task<IReadOnlyList<ReplenishmentTaskDto>> EvaluateAndGenerateTasksAsync(Guid warehouseId, string? strategy = null, CancellationToken cancellationToken = default)
    {
        _ = await db.Uoms.FirstOrDefaultAsync(cancellationToken)
            ?? throw new AppException("uom_missing", "No unit of measure found.", 500);

        var generatedTasks = new List<ReplenishmentTask>();
        foreach (var need in await EvaluateNeedsAsync(warehouseId, strategy, cancellationToken))
        {
            if (need.SourceLocationId is not { } sourceLocationId || need.SourceUomId is not { } sourceUomId || need.ProposedQuantity <= 0) continue;
            var taskNumber = $"REP-{DateTime.UtcNow:yyyyMMdd}-{need.RuleId.ToString()[..4]}-{Guid.NewGuid().ToString()[..4]}".ToUpper();
            var task = new ReplenishmentTask(
                taskNumber,
                warehouseId,
                sourceLocationId,
                need.DestinationLocationId,
                need.ItemId,
                sourceUomId,
                need.ProposedQuantity,
                need.Strategy,
                need.RuleId,
                need.ProductVariantId,
                need.SourceBatchId,
                priority: need.Priority);

            generatedTasks.Add(task);
            db.ReplenishmentTasks.Add(task);
        }

        await db.SaveChangesAsync(cancellationToken);

        return generatedTasks.Select(ToDto).ToList();
    }

    /// <summary>
    /// Read-only: which active rules are at or below their minimum, how much they need, and the FEFO source that would fill them.
    /// Saves nothing (the AI tool replenishment.evaluate uses it; generating tasks is EvaluateAndGenerateTasksAsync).
    /// </summary>
    public async Task<IReadOnlyList<ReplenishmentNeedDto>> EvaluateNeedsAsync(Guid warehouseId, string? strategy = null, CancellationToken cancellationToken = default)
    {
        var rulesQuery = db.ReplenishmentRules
            .AsNoTracking()
            .Include(r => r.DestinationLocation)
            .Include(r => r.Item)
            .Where(r => r.WarehouseId == warehouseId && r.IsActive);

        if (!string.IsNullOrWhiteSpace(strategy))
            rulesQuery = rulesQuery.Where(r => r.Strategy == strategy.Trim());

        var rules = await rulesQuery.OrderBy(r => r.Priority).ToListAsync(cancellationToken);
        var needs = new List<ReplenishmentNeedDto>();

        foreach (var rule in rules)
        {
            // Calculate current stock in destination location
            var destStock = await db.StockBalances
                .Where(b => b.WarehouseId == warehouseId && b.LocationId == rule.DestinationLocationId && b.ItemId == rule.ItemId)
                .SumAsync(b => (decimal?)b.Quantity, cancellationToken) ?? 0;

            if (destStock > rule.MinQuantity) continue;

            decimal need = rule.Strategy switch
            {
                "FixedQuantity" => rule.ReplenishQuantity,
                _ => Math.Max(rule.ReplenishQuantity, rule.MaxQuantity - destStock)
            };

            if (need <= 0) continue;

            // Find eligible source stock batch (FEFO order: earliest expiry date)
            var sourceBalance = await db.StockBalances
                .AsNoTracking()
                .Include(b => b.Batch)
                .Include(b => b.StockStatus)
                .Include(b => b.Location)
                .Where(b => b.WarehouseId == warehouseId &&
                            b.LocationId != rule.DestinationLocationId &&
                            b.ItemId == rule.ItemId &&
                            b.StockStatus.IsAvailable &&
                            (b.Quantity - b.AllocatedQuantity) > 0)
                .OrderBy(b => b.Batch != null ? b.Batch.ExpiryDate : DateTime.MaxValue)
                .FirstOrDefaultAsync(cancellationToken);

            var sourceAvailable = sourceBalance is null ? 0 : sourceBalance.Quantity - sourceBalance.AllocatedQuantity;
            needs.Add(new ReplenishmentNeedDto(
                rule.Id,
                rule.Strategy,
                rule.Priority,
                rule.ItemId,
                rule.Item?.Sku,
                rule.ProductVariantId,
                rule.DestinationLocationId,
                rule.DestinationLocation?.Code,
                destStock,
                rule.MinQuantity,
                rule.MaxQuantity,
                need,
                sourceBalance?.LocationId,
                sourceBalance?.Location?.Code,
                sourceBalance?.BatchId,
                sourceBalance?.Batch?.Number,
                sourceBalance?.Batch?.ExpiryDate,
                sourceBalance?.UomId,
                sourceAvailable,
                sourceBalance is null ? 0 : Math.Min(need, sourceAvailable)));
        }

        return needs;
    }

    // P7-36 Task execution via scan (source -> item/pallet -> destination)
    public async Task<ReplenishmentTaskDto> ExecuteTaskAsync(ExecuteReplenishmentTaskRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var task = await db.ReplenishmentTasks
            .Include(t => t.Rule)
            .Include(t => t.Item)
            .Include(t => t.SourceLocation)
            .Include(t => t.DestinationLocation)
            .Include(t => t.Uom)
            .Include(t => t.Batch)
            .FirstOrDefaultAsync(t => t.Id == request.TaskId, cancellationToken)
            ?? throw new AppException("task_not_found", "Replenishment task not found.", 404);

        if (task.Status == "Completed" || task.Status == "Cancelled")
            throw new AppException("task_closed", $"Task is already {task.Status}.", 400);

        // Validate scanned source location barcode
        if (task.SourceLocation.Barcode != request.ScannedSourceLocation.Trim())
            throw new AppException("scan_mismatch_source", $"Scanned source location ({request.ScannedSourceLocation}) does not match expected ({task.SourceLocation.Barcode}).", 400);

        // Validate scanned item SKU / barcode
        if (task.Item.Sku != request.ScannedItemOrBarcode.Trim() && task.Item.Barcode != request.ScannedItemOrBarcode.Trim())
            throw new AppException("scan_mismatch_item", "Scanned item or barcode does not match task item.", 400);

        // Validate scanned destination location barcode
        if (task.DestinationLocation.Barcode != request.ScannedDestinationLocation.Trim())
            throw new AppException("scan_mismatch_dest", $"Scanned destination location ({request.ScannedDestinationLocation}) does not match expected ({task.DestinationLocation.Barcode}).", 400);

        // Post stock movement
        var postRequest = new PostStockRequest(
            $"POST-{task.TaskNumber}",
            "Transfer",
            "ReplenishmentTask",
            task.TaskNumber,
            Reason: $"Replenishment execution: {task.Strategy}",
            Items:
            [
                new PostStockItemRequest(
                    task.ItemId,
                    request.ActualQuantity,
                    task.UomId,
                    ProductVariantId: task.ProductVariantId,
                    BatchId: request.BatchId ?? task.BatchId,
                    FromWarehouseId: task.WarehouseId,
                    ToWarehouseId: task.WarehouseId,
                    FromLocationId: task.SourceLocationId,
                    ToLocationId: task.DestinationLocationId)
            ]);

        await stockPosting.PostTransactionAsync(postRequest, cancellationToken);

        task.Complete(request.ActualQuantity, request.Notes);
        await db.SaveChangesAsync(cancellationToken);

        return ToDto(task);
    }

    private static ReplenishmentTaskDto ToDto(ReplenishmentTask t) => new(
        t.Id,
        t.TaskNumber,
        t.RuleId,
        t.Strategy,
        t.WarehouseId,
        t.Warehouse?.Name ?? string.Empty,
        t.SourceLocationId,
        t.SourceLocation?.Barcode ?? string.Empty,
        t.DestinationLocationId,
        t.DestinationLocation?.Barcode ?? string.Empty,
        t.ItemId,
        t.Item?.Sku ?? string.Empty,
        t.Item?.NameEn ?? string.Empty,
        t.ProductVariantId,
        t.ProductVariant?.VariantSku,
        t.BatchId,
        t.Batch?.Number,
        t.PackagingUnitId,
        t.PackagingUnit?.Barcode,
        t.RequestedQuantity,
        t.CompletedQuantity,
        t.UomId,
        t.Uom?.Code ?? string.Empty,
        t.Status,
        t.Priority,
        t.AssignedToUserId,
        t.CreatedAt,
        t.CompletedAt,
        t.Notes);
}
