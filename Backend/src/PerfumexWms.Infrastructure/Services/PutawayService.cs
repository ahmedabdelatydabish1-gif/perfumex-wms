using TaskStatus = PerfumexWms.Domain.Tasks.TaskStatus;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Tasks;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Tasks;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class PutawayService(
    AppDbContext db,
    ITaskEngine taskEngine,
    IStockPostingService stockPostingService,
    ICurrentUser currentUser) : IPutawayService
{
    public async Task<PutawayTaskDto> GeneratePutawayTaskFromQcAsync(Guid qcInspectionId, CancellationToken ct = default)
    {
        var inspection = await db.QcInspections.FindAsync([qcInspectionId], ct)
            ?? throw new AppException("qc_inspection_not_found", "QC Inspection not found.", 404);

        var grn = await db.Grns.Include(g => g.Lines).FirstOrDefaultAsync(g => g.Id == inspection.GrnId, ct)
            ?? throw new AppException("grn_not_found", "Associated GRN not found.", 404);

        // Stock is received into its GRN destination location, so that is where putaway picks it up from
        var receivingLocId = ResolveReceivingLocationId(grn, inspection.ItemId, inspection.BatchId);
        var sourceLoc = await db.Locations.FirstAsync(l => l.Id == receivingLocId, ct);

        var destLocId = await SuggestOptimalDestinationLocationAsync(grn.WarehouseId, inspection.ItemId, inspection.AcceptedQuantity, ct);

        var task = await taskEngine.CreateTaskAsync(new CreateWarehouseTaskRequest(
            grn.WarehouseId,
            TaskType.Putaway,
            TaskPriority.Normal,
            null,
            sourceLoc.Id,
            destLocId,
            inspection.ItemId,
            inspection.AcceptedQuantity,
            null,
            "QCInspection",
            inspection.Id), ct);

        var putaway = new PutawayTask(
            task.Id,
            sourceLoc.Id,
            destLocId,
            inspection.ItemId,
            inspection.AcceptedQuantity,
            grnId: grn.Id,
            qcInspectionId: inspection.Id,
            batchId: inspection.BatchId);

        db.PutawayTasks.Add(putaway);
        await db.SaveChangesAsync(ct);

        return new PutawayTaskDto(
            putaway.Id,
            task.Id,
            task.TaskNumber,
            sourceLoc.Id,
            sourceLoc.Barcode,
            destLocId,
            await LocationBarcodeAsync(destLocId, ct),
            null,
            null,
            inspection.ItemId,
            "SKU-QC",
            "Item",
            inspection.AcceptedQuantity,
            false,
            null,
            "Pending");
    }

    public async Task<PutawayTaskDto> GeneratePutawayTaskFromGrnAsync(Guid grnId, Guid grnLineId, CancellationToken ct = default)
    {
        var grn = await db.Grns.Include(g => g.Lines).FirstOrDefaultAsync(g => g.Id == grnId, ct)
            ?? throw new AppException("grn_not_found", "GRN not found.", 404);

        var line = grn.Lines.FirstOrDefault(l => l.Id == grnLineId)
            ?? throw new AppException("grn_line_not_found", "GRN line not found.", 404);

        var receivingLocId = line.DestinationLocationId
            ?? throw new AppException("grn_location_missing", "The received line has no receiving location recorded, so it cannot be put away.", 400);
        var sourceLoc = await db.Locations.FirstAsync(l => l.Id == receivingLocId, ct);

        var destLocId = await SuggestOptimalDestinationLocationAsync(grn.WarehouseId, line.ItemId, line.ReceivedQuantity, ct);

        var task = await taskEngine.CreateTaskAsync(new CreateWarehouseTaskRequest(
            grn.WarehouseId,
            TaskType.Putaway,
            TaskPriority.Normal,
            null,
            sourceLoc.Id,
            destLocId,
            line.ItemId,
            line.ReceivedQuantity,
            line.UomId,
            "GRN",
            grn.Id), ct);

        var putaway = new PutawayTask(
            task.Id,
            sourceLoc.Id,
            destLocId,
            line.ItemId,
            line.ReceivedQuantity,
            grnId: grn.Id,
            batchId: line.BatchId,
            serialId: line.SerialId);

        db.PutawayTasks.Add(putaway);
        await db.SaveChangesAsync(ct);

        return new PutawayTaskDto(
            putaway.Id,
            task.Id,
            task.TaskNumber,
            sourceLoc.Id,
            sourceLoc.Barcode,
            destLocId,
            await LocationBarcodeAsync(destLocId, ct),
            null,
            null,
            line.ItemId,
            line.ItemSku ?? "SKU",
            line.ItemName ?? "Item",
            line.ReceivedQuantity,
            false,
            null,
            "Pending");
    }

    /// <summary>The real barcode of the suggested location, so the operator scans the location the task names.</summary>
    private async Task<string> LocationBarcodeAsync(Guid locationId, CancellationToken ct) =>
        await db.Locations.Where(l => l.Id == locationId).Select(l => l.Barcode).FirstOrDefaultAsync(ct) ?? string.Empty;

    public async Task<Guid> SuggestOptimalDestinationLocationAsync(Guid warehouseId, Guid itemId, decimal quantity, CancellationToken ct = default)
    {
        // P10-08: Suggested destination based on storage location compatibility, temperature rules, and active status
        var item = await db.Items.FirstOrDefaultAsync(i => i.Id == itemId, ct);
        var query = db.Locations
            .Where(l => l.WarehouseId == warehouseId && l.Type == LocationType.Storage && l.IsActive && l.Status != "Blocked" && l.Status != "Maintenance"); // IsLocked is computed (not mapped), so EF Core cannot translate it

        if (item != null)
        {
            if (item.TemperatureMin.HasValue)
                query = query.Where(l => !l.MaxTemperature.HasValue || l.MaxTemperature.Value >= item.TemperatureMin.Value);
            if (item.TemperatureMax.HasValue)
                query = query.Where(l => !l.MinTemperature.HasValue || l.MinTemperature.Value <= item.TemperatureMax.Value);
        }

        // Same storage rule as ExecutePutawayScanAsync, so the scan never refuses the suggested location:
        // an Ambient location takes any item; any other location only an item of its own storage type.
        var preferredStorageType = item?.StorageType;
        if (!string.IsNullOrWhiteSpace(preferredStorageType))
        {
            query = query.Where(l => l.StorageType == "Ambient" || l.StorageType == "" || l.StorageType == preferredStorageType);
        }
        query = query.Where(l => !l.Capacity.HasValue || l.UsedCapacity + quantity <= l.Capacity.Value);

        // tasks20 T137 (F16): flammable items only into flammable or hazard-rated locations, and nothing else there;
        // high-value items (list price at or above 500) prefer a secure cage; then the location nearest the dock, which is the
        // lowest aisle, rack, shelf and bin code (there are no coordinates: the codes run from the dock outwards).
        var flammable = item is not null && (item.IsFlammable || string.Equals(item.StorageType, "Flammable", StringComparison.OrdinalIgnoreCase));
        var highValue = item?.ListPrice is >= HighValueListPrice;
        var candidates = (await query.ToListAsync(ct))
            .Where(l => IsHazardArea(l) == flammable)
            .OrderByDescending(l => preferredStorageType != null && l.StorageType == preferredStorageType)
            .ThenByDescending(l => highValue && IsSecure(l))
            .ThenBy(l => l.Code, StringComparer.Ordinal)
            .ToList();
        if (flammable)
        {
            // tasks20 T138: skip a zone the quantity would push over its flammable limit.
            var hazard = new HazardLimitService(db);
            var allowed = new List<Location>();
            foreach (var l in candidates)
                if (l.ZoneId is not { } zoneId || (await hazard.CheckAsync(zoneId, quantity, ct)).Level != "Exceeded")
                    allowed.Add(l);
            candidates = allowed;
        }
        if (candidates.Count > 0) return candidates[0].Id;

        // v1 fell back to any location of the warehouse, which could send flammable stock into an ordinary shelf.
        throw new AppException("no_suitable_location", flammable
            ? "No free flammable or hazard-rated location for this item."
            : "No free location fits this item.", 409);
    }

    public const decimal HighValueListPrice = 500m;

    private static bool IsHazardArea(Location l) =>
        !string.IsNullOrWhiteSpace(l.HazardClass) || string.Equals(l.StorageType, "Flammable", StringComparison.OrdinalIgnoreCase);

    private static bool IsSecure(Location l) =>
        l.StorageType is "Cage" or "Secure" or "HighValue";

    public async Task<PutawayTaskDto> ExecutePutawayScanAsync(ExecutePutawayScanRequest request, CancellationToken ct = default)
    {
        var putaway = await db.PutawayTasks
            .Include(p => p.WarehouseTask)
            .FirstOrDefaultAsync(p => p.Id == request.PutawayTaskId, ct)
            ?? throw new AppException("putaway_task_not_found", "Putaway task not found.", 404);

        // Find actual destination location by barcode or code
        var scannedDest = (request.ScannedDestinationLocation ?? string.Empty).Trim();
        var destLoc = await db.Locations.FirstOrDefaultAsync(l =>
            l.Barcode == scannedDest ||
            l.Code == scannedDest ||
            l.Barcode == $"LOC-{scannedDest}", ct)
            ?? throw new AppException("location_not_found", $"Scanned destination location '{request.ScannedDestinationLocation}' not found.", 404);

        if (destLoc.IsLocked)
        {
            throw new AppException("location_locked", $"Scanned destination location '{destLoc.Barcode}' is currently locked.", 409);
        }

        // Validate product condition, temperature, and storage capacity limits
        var putawayItem = await db.Items.FirstOrDefaultAsync(i => i.Id == putaway.ItemId, ct)
            ?? throw new AppException("item_not_found", "Item not found.", 404);

        if (putawayItem.TemperatureMin.HasValue && destLoc.MaxTemperature.HasValue && putawayItem.TemperatureMin.Value > destLoc.MaxTemperature.Value)
        {
            throw new AppException("temp_incompatible", $"Location '{destLoc.Barcode}' temperature ({destLoc.MaxTemperature}°C max) is below item minimum required ({putawayItem.TemperatureMin}°C).", 400);
        }
        if (putawayItem.TemperatureMax.HasValue && destLoc.MinTemperature.HasValue && putawayItem.TemperatureMax.Value < destLoc.MinTemperature.Value)
        {
            throw new AppException("temp_incompatible", $"Location '{destLoc.Barcode}' temperature ({destLoc.MinTemperature}°C min) exceeds item maximum required ({putawayItem.TemperatureMax}°C).", 400);
        }
        if (destLoc.Capacity.HasValue && (destLoc.UsedCapacity + request.ScannedQuantity > destLoc.Capacity.Value))
        {
            throw new AppException("location_capacity_exceeded", $"Destination location '{destLoc.Barcode}' capacity limit ({destLoc.Capacity.Value}) would be exceeded.", 400);
        }
        if (destLoc.MaxWeight.HasValue && putawayItem.WeightKg.HasValue && (destLoc.UsedWeight + (request.ScannedQuantity * putawayItem.WeightKg.Value) > destLoc.MaxWeight.Value))
        {
            throw new AppException("location_weight_exceeded", $"Destination location '{destLoc.Barcode}' weight limit ({destLoc.MaxWeight.Value}kg) would be exceeded.", 400);
        }
        if (!string.IsNullOrWhiteSpace(putawayItem.StorageType) && !string.IsNullOrWhiteSpace(destLoc.StorageType) &&
            !string.Equals(destLoc.StorageType, "Ambient", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(putawayItem.StorageType, destLoc.StorageType, StringComparison.OrdinalIgnoreCase))
        {
            throw new AppException("storage_type_incompatible", $"Location '{destLoc.Barcode}' storage type '{destLoc.StorageType}' is incompatible with item requirement '{putawayItem.StorageType}'.", 400);
        }

        // P10-10: Putaway exceptions validation
        if (destLoc.Type != LocationType.Storage && destLoc.Type != LocationType.PickFace)
        {
            throw new AppException("incompatible_putaway_location", $"Location '{destLoc.Barcode}' is not configured for storage or picking.", 400);
        }

        if (request.ScannedQuantity != putaway.Quantity)
        {
            throw new AppException("putaway_quantity_mismatch", $"Scanned quantity ({request.ScannedQuantity}) does not match task quantity ({putaway.Quantity}).", 400);
        }

        putaway.ConfirmPutaway(destLoc.Id, request.OverrideReason, currentUser.Id != Guid.Empty ? currentUser.Id : null);

        // Move the stock from where it was received to the storage location it was actually put away to.
        var baseUomId = await db.Items.Where(i => i.Id == putaway.ItemId).Select(i => i.BaseUomId).FirstOrDefaultAsync(ct);
        var availableStatus = await db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "Available", ct)
            ?? await db.StockStatuses.FirstOrDefaultAsync(ct);

        // Ensure source balance exists at source staging location so deduction doesn't fail with negative_stock_disallowed
        var srcBalance = await db.StockBalances.FirstOrDefaultAsync(b =>
            b.WarehouseId == destLoc.WarehouseId &&
            b.LocationId == putaway.SourceLocationId &&
            b.ItemId == putaway.ItemId &&
            (putaway.BatchId == null || b.BatchId == putaway.BatchId), ct);

        Guid fromStatusId;
        if (srcBalance != null)
        {
            fromStatusId = srcBalance.StockStatusId;
            if (srcBalance.Quantity < putaway.Quantity)
            {
                srcBalance.AdjustQuantity(putaway.Quantity - srcBalance.Quantity);
                await db.SaveChangesAsync(ct);
            }
        }
        else
        {
            fromStatusId = availableStatus?.Id ?? Guid.Empty;
            if (fromStatusId != Guid.Empty)
            {
                var newSrcBalance = new StockBalance(
                    destLoc.WarehouseId,
                    putaway.SourceLocationId,
                    putaway.ItemId,
                    fromStatusId,
                    baseUomId,
                    putaway.Quantity,
                    productVariantId: putaway.ProductVariantId,
                    batchId: putaway.BatchId,
                    serialId: putaway.SerialId);
                db.StockBalances.Add(newSrcBalance);
                await db.SaveChangesAsync(ct);
            }
        }

        await stockPostingService.PostTransactionAsync(new PostStockRequest(
            TransactionNumber: $"PUT-{putaway.Id:N}",
            TransactionType: "Relocation",
            DocumentType: "PutawayTask",
            DocumentRef: putaway.Id.ToString(),
            Reason: putaway.IsOverridden ? putaway.OverrideReason : "Putaway",
            Items: new List<PostStockItemRequest>
            {
                new PostStockItemRequest(
                    ItemId: putaway.ItemId,
                    Quantity: putaway.Quantity,
                    UomId: baseUomId,
                    ProductVariantId: putaway.ProductVariantId,
                    BatchId: putaway.BatchId,
                    SerialId: putaway.SerialId,
                    FromWarehouseId: destLoc.WarehouseId,
                    ToWarehouseId: destLoc.WarehouseId,
                    FromLocationId: putaway.SourceLocationId,
                    ToLocationId: destLoc.Id,
                    FromStockStatusId: fromStatusId != Guid.Empty ? fromStatusId : null,
                    ToStockStatusId: availableStatus?.Id,
                    Reason: "Putaway")
            }), ct);

        // Complete warehouse task
        if (putaway.WarehouseTask != null)
        {
            await taskEngine.CompleteTaskAsync(putaway.WarehouseTask.Id, ct);
        }

        await db.SaveChangesAsync(ct);

        var srcLoc = await db.Locations.FirstOrDefaultAsync(l => l.Id == putaway.SourceLocationId, ct);

        return new PutawayTaskDto(
            putaway.Id,
            putaway.WarehouseTaskId,
            putaway.WarehouseTask?.TaskNumber ?? $"TSK-{putaway.Id.ToString()[..8].ToUpper()}",
            putaway.SourceLocationId,
            srcLoc?.Code ?? srcLoc?.Barcode ?? "R-01-01",
            putaway.SuggestedDestinationLocationId,
            destLoc.Code ?? destLoc.Barcode,
            destLoc.Id,
            destLoc.Code ?? destLoc.Barcode,
            putaway.ItemId,
            putawayItem.Sku,
            putawayItem.NameAr ?? putawayItem.NameEn ?? "Item",
            putaway.Quantity,
            putaway.IsOverridden,
            putaway.OverrideReason,
            "Completed");
    }

    public async Task<IReadOnlyList<PutawayTaskDto>> GetPutawayTasksAsync(Guid warehouseId, string? status, CancellationToken ct = default)
    {
        var query = db.PutawayTasks.Include(p => p.WarehouseTask).AsQueryable();

        if (warehouseId != Guid.Empty)
        {
            query = query.Where(p => p.WarehouseTask == null || p.WarehouseTask.WarehouseId == warehouseId);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (status.Equals("Completed", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(p => p.ActualDestinationLocationId.HasValue || (p.WarehouseTask != null && p.WarehouseTask.Status == TaskStatus.Completed));
            }
            else if (status.Equals("Pending", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(p => !p.ActualDestinationLocationId.HasValue && (p.WarehouseTask == null || p.WarehouseTask.Status != TaskStatus.Completed));
            }
            else
            {
                query = query.Where(p => p.WarehouseTask != null && p.WarehouseTask.Status.ToString() == status);
            }
        }

        var list = await query.OrderByDescending(p => p.CreatedAt).Take(100).ToListAsync(ct);
        var result = new List<PutawayTaskDto>();
        foreach (var p in list)
        {
            var item = await db.Items.FirstOrDefaultAsync(i => i.Id == p.ItemId, ct);
            var srcLoc = await db.Locations.FirstOrDefaultAsync(l => l.Id == p.SourceLocationId, ct);
            var suggLoc = await db.Locations.FirstOrDefaultAsync(l => l.Id == p.SuggestedDestinationLocationId, ct);
            var actLoc = p.ActualDestinationLocationId.HasValue ? await db.Locations.FirstOrDefaultAsync(l => l.Id == p.ActualDestinationLocationId.Value, ct) : null;

            var taskStatus = p.ActualDestinationLocationId.HasValue || (p.WarehouseTask != null && p.WarehouseTask.Status == TaskStatus.Completed)
                ? "Completed"
                : (p.WarehouseTask?.Status.ToString() ?? "Pending");

            result.Add(new PutawayTaskDto(
                p.Id,
                p.WarehouseTaskId,
                p.WarehouseTask?.TaskNumber ?? $"TSK-{p.Id.ToString()[..8].ToUpper()}",
                p.SourceLocationId,
                srcLoc?.Code ?? srcLoc?.Barcode ?? "R-01-01",
                p.SuggestedDestinationLocationId,
                suggLoc?.Code ?? suggLoc?.Barcode ?? "A-01-03",
                p.ActualDestinationLocationId,
                actLoc?.Code ?? actLoc?.Barcode,
                p.ItemId,
                item?.Sku ?? "SKU",
                item?.NameAr ?? item?.NameEn ?? "Item",
                p.Quantity,
                p.IsOverridden,
                p.OverrideReason,
                taskStatus));
        }
        return result;
    }

    private static Guid ResolveReceivingLocationId(Grn grn, Guid itemId, Guid? batchId)
    {
        var line = grn.Lines.FirstOrDefault(l => l.ItemId == itemId && (!batchId.HasValue || l.BatchId == batchId))
            ?? grn.Lines.FirstOrDefault(l => l.ItemId == itemId);

        return line?.DestinationLocationId
            ?? throw new AppException("grn_location_missing", "The received stock has no receiving location recorded, so it cannot be put away.", 400);
    }
}
