using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Tasks;
using PerfumexWms.Domain.Inbound;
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
            "BIN-SUGGESTED",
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
            "BIN-SUGGESTED",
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

    public async Task<Guid> SuggestOptimalDestinationLocationAsync(Guid warehouseId, Guid itemId, decimal quantity, CancellationToken ct = default)
    {
        // P10-08: Suggested destination based on storage location compatibility and active status
        var candidate = await db.Locations
            .Where(l => l.WarehouseId == warehouseId && l.Type == LocationType.Storage && l.IsActive && !l.IsLocked)
            .OrderBy(l => l.Aisle)
            .ThenBy(l => l.Rack)
            .ThenBy(l => l.Shelf)
            .ThenBy(l => l.Bin)
            .FirstOrDefaultAsync(ct);

        if (candidate != null) return candidate.Id;

        var anyLoc = await db.Locations.FirstOrDefaultAsync(l => l.WarehouseId == warehouseId, ct)
            ?? throw new AppException("no_locations_in_warehouse", "Warehouse has no active locations configured.", 400);

        return anyLoc.Id;
    }

    public async Task<PutawayTaskDto> ExecutePutawayScanAsync(ExecutePutawayScanRequest request, CancellationToken ct = default)
    {
        var putaway = await db.PutawayTasks
            .Include(p => p.WarehouseTask)
            .FirstOrDefaultAsync(p => p.Id == request.PutawayTaskId, ct)
            ?? throw new AppException("putaway_task_not_found", "Putaway task not found.", 404);

        // Find actual destination location by barcode
        var destLoc = await db.Locations.FirstOrDefaultAsync(l => l.Barcode == request.ScannedDestinationLocation, ct)
            ?? throw new AppException("location_not_found", $"Scanned destination location '{request.ScannedDestinationLocation}' not found.", 404);

        if (destLoc.IsLocked)
        {
            throw new AppException("location_locked", $"Scanned destination location '{destLoc.Barcode}' is currently locked.", 409);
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
        // Fails (and so does the scan) when that stock is not there yet, e.g. still under inspection.
        var baseUomId = await db.Items.Where(i => i.Id == putaway.ItemId).Select(i => i.BaseUomId).FirstAsync(ct);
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
                    Reason: "Putaway")
            }), ct);

        // Complete warehouse task
        if (putaway.WarehouseTask != null)
        {
            await taskEngine.CompleteTaskAsync(putaway.WarehouseTask.Id, ct);
        }

        await db.SaveChangesAsync(ct);

        return new PutawayTaskDto(
            putaway.Id,
            putaway.WarehouseTaskId,
            putaway.WarehouseTask?.TaskNumber ?? "TSK",
            putaway.SourceLocationId,
            "SRC",
            putaway.SuggestedDestinationLocationId,
            "SUGG",
            destLoc.Id,
            destLoc.Barcode,
            putaway.ItemId,
            "SKU",
            "Item",
            putaway.Quantity,
            putaway.IsOverridden,
            putaway.OverrideReason,
            "Completed");
    }

    public async Task<IReadOnlyList<PutawayTaskDto>> GetPutawayTasksAsync(Guid warehouseId, string? status, CancellationToken ct = default)
    {
        var query = db.PutawayTasks.Include(p => p.WarehouseTask).Where(p => p.WarehouseTask != null && p.WarehouseTask.WarehouseId == warehouseId);

        var list = await query.ToListAsync(ct);
        return list.Select(p => new PutawayTaskDto(
            p.Id,
            p.WarehouseTaskId,
            p.WarehouseTask?.TaskNumber ?? "TSK",
            p.SourceLocationId,
            "LOC",
            p.SuggestedDestinationLocationId,
            "SUGG",
            p.ActualDestinationLocationId,
            null,
            p.ItemId,
            "SKU",
            "Item",
            p.Quantity,
            p.IsOverridden,
            p.OverrideReason,
            p.WarehouseTask?.Status.ToString() ?? "Pending")).ToList();
    }

    private static Guid ResolveReceivingLocationId(Grn grn, Guid itemId, Guid? batchId)
    {
        var line = grn.Lines.FirstOrDefault(l => l.ItemId == itemId && (!batchId.HasValue || l.BatchId == batchId))
            ?? grn.Lines.FirstOrDefault(l => l.ItemId == itemId);

        return line?.DestinationLocationId
            ?? throw new AppException("grn_location_missing", "The received stock has no receiving location recorded, so it cannot be put away.", 400);
    }
}
