using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Tasks;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Tasks;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class TransferService(
    AppDbContext db,
    IStockPostingService stockPostingService,
    ICurrentUser currentUser) : ITransferService
{
    // ---------- Intra-warehouse relocation ----------

    public async Task<InternalTransferDto> RelocateStockAsync(CreateInternalTransferRequest request, CancellationToken ct = default)
    {
        if (request.Quantity <= 0)
            throw new AppException("invalid_quantity", "Quantity must be greater than zero.", 400);

        var sourceLoc = await db.Locations.FindAsync([request.SourceLocationId], ct)
            ?? throw new AppException("source_location_not_found", "Source location not found.", 404);

        var destLoc = await db.Locations.FindAsync([request.DestinationLocationId], ct)
            ?? throw new AppException("dest_location_not_found", "Destination location not found.", 404);

        if (sourceLoc.WarehouseId != request.WarehouseId || destLoc.WarehouseId != request.WarehouseId)
            throw new AppException("location_warehouse_mismatch", "Source and destination must belong to the selected warehouse.", 400);

        if (sourceLoc.Id == destLoc.Id)
            throw new AppException("same_location", "Source and destination locations must be different.", 400);

        // Optional batch selection: the batch must belong to the item and still be usable.
        PerfumexWms.Domain.Inventory.Batch? batch = null;
        if (request.BatchId.HasValue)
        {
            batch = await db.Batches.FindAsync([request.BatchId.Value], ct)
                ?? throw new AppException("batch_not_found", "The selected batch was not found.", 404);

            if (batch.ItemId != request.ItemId)
                throw new AppException("batch_item_mismatch", "The selected batch does not belong to this item.", 400);

            if (batch.IsExpired || batch.Status is "Recalled" or "Depleted")
                throw new AppException("batch_not_usable", "The selected batch is expired, recalled or depleted.", 409);
        }

        // Check what the source location really holds for this item/batch before posting.
        var availableQty = await stockPostingService.GetAvailableStockAsync(
            request.WarehouseId, sourceLoc.Id, request.ItemId, null, request.BatchId, ct);
        if (availableQty < request.Quantity)
            throw new AppException("insufficient_stock",
                $"Only {availableQty} is available in the source location for this selection.", 409);

        var availableStatus = await GetAvailableStatusAsync(ct);
        var condition = await GetDefaultConditionAsync(ct);

        var transferNumber = NewNumber("REL");
        var transfer = new InternalTransfer(
            transferNumber,
            request.WarehouseId,
            request.SourceLocationId,
            request.DestinationLocationId,
            request.ItemId,
            request.Quantity,
            request.UomId,
            request.ReasonCode ?? "Relocation",
            currentUser.Id != Guid.Empty ? currentUser.Id : null,
            request.BatchId);

        // Both legs carry the warehouse, so the posting service moves the balance
        // out of the source location and into the destination location.
        var postRes = await stockPostingService.PostTransactionAsync(new PostStockRequest(
            request.WarehouseId,
            StockTransactionType.Transfer,
            transferNumber,
            [
                new PostStockItemRequest(
                    ItemId: request.ItemId,
                    Quantity: request.Quantity,
                    UomId: request.UomId,
                    BatchId: request.BatchId,
                    FromWarehouseId: request.WarehouseId,
                    FromLocationId: sourceLoc.Id,
                    FromStockStatusId: availableStatus.Id,
                    FromProductConditionId: condition.Id,
                    ToWarehouseId: request.WarehouseId,
                    ToLocationId: destLoc.Id,
                    ToStockStatusId: availableStatus.Id,
                    ToProductConditionId: condition.Id,
                    Notes: $"Relocation from {sourceLoc.Barcode} to {destLoc.Barcode}")
            ],
            Reason: request.ReasonCode ?? "Relocation"), ct);

        transfer.MarkCompleted(currentUser.Id != Guid.Empty ? currentUser.Id : Guid.NewGuid(), postRes.TransactionId);

        db.InternalTransfers.Add(transfer);
        await db.SaveChangesAsync(ct);

        var item = await ItemInfoAsync(transfer.ItemId, ct);
        return new InternalTransferDto(
            transfer.Id,
            transfer.TransferNumber,
            transfer.WarehouseId,
            transfer.SourceLocationId,
            sourceLoc.Barcode,
            transfer.DestinationLocationId,
            destLoc.Barcode,
            transfer.ItemId,
            item.Sku,
            item.Name,
            transfer.Quantity,
            transfer.Status,
            transfer.ReasonCode,
            transfer.PostedStockTransactionId,
            transfer.BatchId,
            batch?.Number);
    }

    public async Task<IReadOnlyList<InternalTransferDto>> GetInternalTransfersAsync(Guid warehouseId, CancellationToken ct = default)
    {
        var list = await db.InternalTransfers
            .AsNoTracking()
            .Where(t => t.WarehouseId == warehouseId)
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync(ct);

        var result = new List<InternalTransferDto>(list.Count);
        foreach (var t in list)
        {
            var sourceBarcode = await LocationBarcodeAsync(t.SourceLocationId, ct);
            var destBarcode = await LocationBarcodeAsync(t.DestinationLocationId, ct);
            var item = await ItemInfoAsync(t.ItemId, ct);

            var batchNumber = t.BatchId.HasValue
                ? await db.Batches.AsNoTracking().Where(b => b.Id == t.BatchId).Select(b => b.Number).FirstOrDefaultAsync(ct)
                : null;

            result.Add(new InternalTransferDto(
                t.Id,
                t.TransferNumber,
                t.WarehouseId,
                t.SourceLocationId,
                sourceBarcode,
                t.DestinationLocationId,
                destBarcode,
                t.ItemId,
                item.Sku,
                item.Name,
                t.Quantity,
                t.Status,
                t.ReasonCode,
                t.PostedStockTransactionId,
                t.BatchId,
                batchNumber));
        }

        return result;
    }

    // ---------- Inter-warehouse transfers (IWT) ----------

    public async Task<InterWarehouseTransferDto> CreateTransferAsync(CreateInterWarehouseTransferRequest request, CancellationToken ct = default)
    {
        if (request.SourceWarehouseId == request.DestinationWarehouseId)
            throw new AppException("same_warehouse", "Source and destination warehouses must be different.", 400);

        var warehouseIds = new[] { request.SourceWarehouseId, request.DestinationWarehouseId };
        var foundCount = await db.Warehouses.CountAsync(w => warehouseIds.Contains(w.Id), ct);
        if (foundCount != 2)
            throw new AppException("warehouse_not_found", "Source or destination warehouse was not found.", 404);

        if (request.Lines is null || request.Lines.Count == 0)
            throw new AppException("lines_required", "A transfer needs at least one line.", 400);

        if (request.Lines.Any(l => l.Quantity <= 0))
            throw new AppException("invalid_quantity", "Every line needs a quantity greater than zero.", 400);

        var transfer = new InterWarehouseTransfer(
            NewNumber("IWT"),
            request.SourceWarehouseId,
            request.DestinationWarehouseId,
            request.Notes);

        foreach (var l in request.Lines)
        {
            transfer.AddLine(l.ItemId, l.Quantity, l.UomId, l.BatchId, l.SerialId);
        }

        db.InterWarehouseTransfers.Add(transfer);
        await db.SaveChangesAsync(ct);

        // Ensure incoming ASN and dock appointment for Destination Warehouse
        await EnsureDestinationAsnAsync(transfer, null, null, ct);

        return await MapTransferAsync(transfer, ct);
    }

    public async Task<InterWarehouseTransferDto> ApproveTransferAsync(Guid transferId, CancellationToken ct = default)
    {
        var transfer = await LoadTransferAsync(transferId, ct);

        if (transfer.Status is not ("Draft" or "PendingApproval"))
            throw new AppException("invalid_transfer_status", $"Only Draft or PendingApproval transfers can be approved. Current: {transfer.Status}", 400);

        transfer.Approve(currentUser.Id != Guid.Empty ? currentUser.Id : Guid.NewGuid());
        await db.SaveChangesAsync(ct);

        return await MapTransferAsync(transfer, ct);
    }

    public async Task<InterWarehouseTransferDto> DispatchTransferAsync(Guid transferId, string? carrier, string? tracking, CancellationToken ct = default)
    {
        var transfer = await LoadTransferAsync(transferId, ct);

        if (transfer.Status != "Approved" && transfer.Status != "Picking")
        {
            throw new AppException("invalid_transfer_status", $"Transfer must be Approved or Picking to dispatch. Current: {transfer.Status}", 400);
        }

        if (transfer.Lines.Count == 0)
            throw new AppException("lines_required", "Transfer has no lines to dispatch.", 400);

        var availableStatus = await GetAvailableStatusAsync(ct);
        var condition = await GetDefaultConditionAsync(ct);

        // Each line is issued from the real location in the source warehouse that holds the stock.
        var items = new List<PostStockItemRequest>(transfer.Lines.Count);
        foreach (var line in transfer.Lines)
        {
            var sourceLocationId = await ResolveSourceLocationAsync(transfer.SourceWarehouseId, availableStatus.Id, line, ct);

            items.Add(new PostStockItemRequest(
                ItemId: line.ItemId,
                Quantity: line.RequestedQuantity,
                UomId: line.UomId,
                BatchId: line.BatchId,
                SerialId: line.SerialId,
                FromWarehouseId: transfer.SourceWarehouseId,
                FromLocationId: sourceLocationId,
                FromStockStatusId: availableStatus.Id,
                FromProductConditionId: condition.Id,
                Notes: $"Dispatched for IWT {transfer.TransferNumber}"));
        }

        // Issue and receipt use different posting numbers so the posting service's
        // idempotency check never swallows the receipt at the destination.
        var postResult = await stockPostingService.PostTransactionAsync(new PostStockRequest(
            transfer.SourceWarehouseId,
            StockTransactionType.Issue,
            $"{transfer.TransferNumber}-ISS",
            items,
            Reason: "InterWarehouseTransfer"), ct);

        transfer.Dispatch(carrier, tracking, postResult.TransactionId);
        await db.SaveChangesAsync(ct);

        // Ensure incoming ASN and dock appointment with carrier and tracking info
        await EnsureDestinationAsnAsync(transfer, carrier, tracking, ct);

        return await MapTransferAsync(transfer, ct);
    }

    public async Task<IReadOnlyList<InTransitStockDto>> GetInTransitStockAsync(Guid? warehouseId, CancellationToken ct = default)
    {
        // The issue at the source took the stock out of the ledger there; until the receipt it is on the road: shipped - received.
        var transfers = await db.InterWarehouseTransfers.AsNoTracking().Include(t => t.Lines)
            .Where(t => (t.Status == "InTransit" || t.Status == "PartiallyReceived")
                        && (warehouseId == null || t.SourceWarehouseId == warehouseId || t.DestinationWarehouseId == warehouseId))
            .ToListAsync(ct);
        return transfers.SelectMany(t => t.Lines
                .Where(l => l.ShippedQuantity - l.ReceivedQuantity > 0)
                .Select(l => new InTransitStockDto(t.Id, t.TransferNumber, t.SourceWarehouseId, t.DestinationWarehouseId, l.ItemId, l.BatchId,
                    l.ShippedQuantity, l.ReceivedQuantity, l.ShippedQuantity - l.ReceivedQuantity, t.ShippedAt)))
            .ToList();
    }

    public async Task<InterWarehouseTransferDto> ReceiveTransferLineAsync(ReceiveTransferScanRequest request, CancellationToken ct = default)
    {
        var transfer = await db.InterWarehouseTransfers
            .Include(t => t.Lines)
            .Include(t => t.Variances)
            .FirstOrDefaultAsync(t => t.Id == request.InterWarehouseTransferId, ct)
            ?? throw new AppException("transfer_not_found", "Transfer not found.", 404);

        if (transfer.Status is not ("InTransit" or "PartiallyReceived"))
            throw new AppException("invalid_transfer_status", $"Lines can only be received while the transfer is in transit. Current: {transfer.Status}", 400);

        var line = transfer.Lines.FirstOrDefault(l => l.Id == request.TransferLineId)
            ?? throw new AppException("transfer_line_not_found", "Transfer line not found.", 404);

        if (line.Status is "Received" or "Variance")
            throw new AppException("line_already_received", "This line has already been received.", 409);

        if (request.ReceivedQuantity < 0 || request.ReceivedQuantity > line.ShippedQuantity)
            throw new AppException("invalid_received_quantity", $"Received quantity must be between 0 and {line.ShippedQuantity}.", 400);

        var destLoc = await db.Locations.FindAsync([request.DestinationLocationId], ct)
            ?? throw new AppException("dest_location_not_found", "Destination location not found.", 404);

        if (destLoc.WarehouseId != transfer.DestinationWarehouseId)
            throw new AppException("location_warehouse_mismatch", "Receiving location must belong to the destination warehouse.", 400);

        // Post stock receipt ONLY for the quantity actually received (P10-16).
        Guid? receiptTransactionId = null;
        if (request.ReceivedQuantity > 0)
        {
            var availableStatus = await GetAvailableStatusAsync(ct);
            var condition = await GetDefaultConditionAsync(ct);
            var shortLineId = line.Id.ToString("N")[..8].ToUpperInvariant();

            var receipt = await stockPostingService.PostTransactionAsync(new PostStockRequest(
                transfer.DestinationWarehouseId,
                StockTransactionType.Receipt,
                $"{transfer.TransferNumber}-RCV-{shortLineId}",
                [
                    new PostStockItemRequest(
                        ItemId: line.ItemId,
                        Quantity: request.ReceivedQuantity,
                        UomId: line.UomId,
                        BatchId: line.BatchId,
                        SerialId: line.SerialId,
                        ToWarehouseId: transfer.DestinationWarehouseId,
                        ToLocationId: destLoc.Id,
                        ToStockStatusId: availableStatus.Id,
                        ToProductConditionId: condition.Id,
                        Notes: $"Received IWT {transfer.TransferNumber}")
                ],
                Reason: "InterWarehouseTransferReceipt"), ct);

            receiptTransactionId = receipt.TransactionId;
        }

        line.RecordReceived(request.ReceivedQuantity);

        // P10-16: a short line opens exactly one variance, never a duplicate on a retry.
        if (request.ReceivedQuantity < line.ShippedQuantity && !transfer.Variances.Any(v => v.TransferLineId == line.Id))
        {
            transfer.Variances.Add(new TransferVariance(transfer.Id, line.Id, line.ItemId, line.ShippedQuantity, line.ReceivedQuantity));
        }

        var allLinesDone = transfer.Lines.All(l => l.Status is "Received" or "Variance");
        var hasOpenVariances = transfer.Variances.Any(IsOpenVariance);

        // Stay PartiallyReceived until every line has been scanned, then Received unless variances remain.
        transfer.MarkReceived(hasOpenVariances || !allLinesDone, receiptTransactionId ?? transfer.PostedReceiptTransactionId);

        await db.SaveChangesAsync(ct);
        return await MapTransferAsync(transfer, ct);
    }

    public async Task<InterWarehouseTransferDto> ReconcileVarianceAsync(ReconcileVarianceRequest request, CancellationToken ct = default)
    {
        var variance = await db.TransferVariances.FindAsync([request.VarianceId], ct)
            ?? throw new AppException("variance_not_found", "Transfer variance not found.", 404);

        variance.Resolve(
            request.InvestigationStatus,
            request.RootCause,
            request.ResolutionNotes,
            currentUser.Id != Guid.Empty ? currentUser.Id : Guid.NewGuid());

        await db.SaveChangesAsync(ct);

        var transfer = await db.InterWarehouseTransfers
            .Include(t => t.Lines)
            .Include(t => t.Variances)
            .FirstAsync(t => t.Id == variance.InterWarehouseTransferId, ct);

        return await MapTransferAsync(transfer, ct);
    }

    public async Task<InterWarehouseTransferDto> CloseTransferAsync(Guid transferId, CancellationToken ct = default)
    {
        var transfer = await LoadTransferAsync(transferId, ct);

        if (transfer.Status is not ("Received" or "PartiallyReceived"))
            throw new AppException("invalid_transfer_status", $"Only received transfers can be closed. Current: {transfer.Status}", 400);

        // P10-17: In-transit reconciliation blocks closing until variances resolved or exception approved
        var unresolvedVariances = transfer.Variances.Where(IsOpenVariance).ToList();

        if (unresolvedVariances.Count > 0)
        {
            throw new AppException("cannot_close_transfer_with_unresolved_variances",
                $"Cannot close transfer {transfer.TransferNumber}: {unresolvedVariances.Count} variance(s) remain open or under investigation.", 409);
        }

        transfer.Close("All items received and variances reconciled.");
        await db.SaveChangesAsync(ct);

        return await MapTransferAsync(transfer, ct);
    }

    public async Task<InterWarehouseTransferDto> GetTransferByIdAsync(Guid id, CancellationToken ct = default)
    {
        var transfer = await LoadTransferAsync(id, ct);
        return await MapTransferAsync(transfer, ct);
    }

    public async Task<IReadOnlyList<InterWarehouseTransferDto>> GetTransfersAsync(Guid? sourceWarehouseId, Guid? destinationWarehouseId, string? status, CancellationToken ct = default)
    {
        var query = db.InterWarehouseTransfers
            .Include(t => t.Lines)
            .Include(t => t.Variances)
            .AsQueryable();

        if (sourceWarehouseId.HasValue)
            query = query.Where(t => t.SourceWarehouseId == sourceWarehouseId.Value);
        if (destinationWarehouseId.HasValue)
            query = query.Where(t => t.DestinationWarehouseId == destinationWarehouseId.Value);
        if (!string.IsNullOrEmpty(status))
            query = query.Where(t => t.Status == status);

        var list = await query.OrderByDescending(t => t.CreatedAt).ToListAsync(ct);

        var result = new List<InterWarehouseTransferDto>(list.Count);
        foreach (var t in list)
        {
            result.Add(await MapTransferAsync(t, ct));
        }

        return result;
    }

    // ---------- Helpers ----------

    private async Task<InterWarehouseTransfer> LoadTransferAsync(Guid id, CancellationToken ct) =>
        await db.InterWarehouseTransfers
            .Include(t => t.Lines)
            .Include(t => t.Variances)
            .FirstOrDefaultAsync(t => t.Id == id, ct)
        ?? throw new AppException("transfer_not_found", "Transfer not found.", 404);

    private async Task<Guid> ResolveSourceLocationAsync(Guid warehouseId, Guid statusId, TransferLine line, CancellationToken ct)
    {
        var query = db.StockBalances
            .AsNoTracking()
            .Where(b => b.WarehouseId == warehouseId
                        && b.ItemId == line.ItemId
                        && b.StockStatusId == statusId
                        && b.Quantity - b.AllocatedQuantity >= line.RequestedQuantity);

        if (line.BatchId.HasValue)
            query = query.Where(b => b.BatchId == line.BatchId);
        if (line.SerialId.HasValue)
            query = query.Where(b => b.SerialId == line.SerialId);

        var balance = await query
            .OrderByDescending(b => b.Quantity - b.AllocatedQuantity)
            .FirstOrDefaultAsync(ct);

        if (balance == null)
        {
            throw new AppException("insufficient_source_stock",
                $"No single location in the source warehouse has {line.RequestedQuantity} available for this line.", 400);
        }

        return balance.LocationId;
    }

    private async Task<InterWarehouseTransferDto> MapTransferAsync(InterWarehouseTransfer t, CancellationToken ct)
    {
        var sourceName = await WarehouseNameAsync(t.SourceWarehouseId, ct);
        var destName = await WarehouseNameAsync(t.DestinationWarehouseId, ct);

        var lines = new List<TransferLineDto>(t.Lines.Count);
        foreach (var l in t.Lines)
        {
            var item = await ItemInfoAsync(l.ItemId, ct);
            lines.Add(new TransferLineDto(
                l.Id,
                l.ItemId,
                item.Sku,
                item.Name,
                l.RequestedQuantity,
                l.ShippedQuantity,
                l.ReceivedQuantity,
                l.Status));
        }

        var variances = new List<TransferVarianceDto>(t.Variances.Count);
        foreach (var v in t.Variances)
        {
            var item = await ItemInfoAsync(v.ItemId, ct);
            variances.Add(new TransferVarianceDto(
                v.Id,
                v.TransferLineId,
                v.ItemId,
                item.Sku,
                v.ShippedQuantity,
                v.ReceivedQuantity,
                v.VarianceQuantity,
                v.InvestigationStatus,
                v.RootCause,
                v.ResolutionNotes));
        }

        return new InterWarehouseTransferDto(
            t.Id,
            t.TransferNumber,
            t.SourceWarehouseId,
            sourceName,
            t.DestinationWarehouseId,
            destName,
            t.Status,
            t.ShippingCarrier,
            t.TrackingNumber,
            t.ShippedAt,
            t.ReceivedAt,
            t.ClosedAt,
            lines,
            variances);
    }

    private async Task<string> WarehouseNameAsync(Guid warehouseId, CancellationToken ct) =>
        await db.Warehouses.AsNoTracking()
            .Where(w => w.Id == warehouseId)
            .Select(w => w.Name)
            .FirstOrDefaultAsync(ct) ?? "Warehouse";

    private async Task<string> LocationBarcodeAsync(Guid locationId, CancellationToken ct) =>
        await db.Locations.AsNoTracking()
            .Where(l => l.Id == locationId)
            .Select(l => l.Barcode)
            .FirstOrDefaultAsync(ct) ?? string.Empty;

    private async Task<(string Sku, string Name)> ItemInfoAsync(Guid itemId, CancellationToken ct)
    {
        var row = await db.Items.AsNoTracking()
            .Where(i => i.Id == itemId)
            .Select(i => new { i.Sku, i.NameEn })
            .FirstOrDefaultAsync(ct);

        return row is null ? (string.Empty, "Item") : (row.Sku, row.NameEn ?? "Item");
    }

    private async Task<StockStatus> GetAvailableStatusAsync(CancellationToken ct) =>
        await db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "Available" || s.IsAvailable, ct)
        ?? await db.StockStatuses.FirstAsync(ct);

    private async Task<ProductCondition> GetDefaultConditionAsync(CancellationToken ct) =>
        await db.ProductConditions.Where(c => c.IsActive).OrderByDescending(c => c.Code == "Good").FirstOrDefaultAsync(ct)
        ?? await db.ProductConditions.FirstAsync(ct);

    private static bool IsOpenVariance(TransferVariance v) =>
        v.InvestigationStatus is not ("Resolved" or "ExceptionApproved" or "LostConfirmed");

    // Unique per transfer: the number doubles as the stock posting key, so it must never repeat.
    private static string NewNumber(string prefix)
    {
        var suffix = Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
        return $"{prefix}-{DateTime.UtcNow:yyyyMMdd}-{suffix}";
    }

    private async Task EnsureDestinationAsnAsync(InterWarehouseTransfer transfer, string? carrier, string? tracking, CancellationToken ct)
    {
        try
        {
            var existingAsn = await db.Asns.FirstOrDefaultAsync(a => a.PoReference == transfer.TransferNumber && a.WarehouseId == transfer.DestinationWarehouseId, ct);
            if (existingAsn != null)
            {
                return;
            }

            var sourceWh = await db.Warehouses.FindAsync([transfer.SourceWarehouseId], ct);
            var destWh = await db.Warehouses.FindAsync([transfer.DestinationWarehouseId], ct);

            var supplier = await db.Suppliers.FirstOrDefaultAsync(s => s.NameEn.Contains("Transfer") || s.NameEn.Contains("Internal"), ct)
                ?? await db.Suppliers.FirstOrDefaultAsync(ct);

            if (supplier == null)
                return;

            var asnCount = await db.Asns.CountAsync(ct);
            var asnNumber = $"ASN-TR-{DateTime.UtcNow:yyyyMMdd}-{asnCount + 1:D4}";
            var carrierName = carrier ?? "الأسطول المبرد الداخلي (Internal Fleet)";
            var trackingNum = tracking ?? transfer.TransferNumber;

            var asn = new Asn(
                asnNumber,
                supplier.Id,
                transfer.TransferNumber,
                DateTime.UtcNow.AddDays(1),
                transfer.DestinationWarehouseId,
                vehicleInfo: $"شاحنة نقل مبردة ({carrierName})",
                shippingReference: trackingNum,
                carrierName: carrierName,
                notes: $"شحنة تحويل بضاعة بين المستودعات ({transfer.TransferNumber}): صادر من {sourceWh?.Name ?? "المستودع المصدر"} إلى {destWh?.Name ?? "المستودع الوجهة"}. تخضع لفحص الجودة والأصالة عند الاستلام.");

            foreach (var line in transfer.Lines)
            {
                var item = await db.Items.FindAsync([line.ItemId], ct);
                var uomId = line.UomId != Guid.Empty ? line.UomId : (item?.BaseUomId ?? Guid.Empty);
                string? batchCode = null;
                DateTime? expiryDate = null;
                if (line.BatchId.HasValue)
                {
                    var b = await db.Batches.FindAsync([line.BatchId.Value], ct);
                    batchCode = b?.Number;
                    expiryDate = b?.ExpiryDate;
                }

                asn.AddLine(line.ItemId, line.RequestedQuantity, uomId, line.ProductVariantId, batchCode, expiryDate, $"تحويل مستودعي: {transfer.TransferNumber}");
            }

            db.Asns.Add(asn);
            await db.SaveChangesAsync(ct);

            var dockLocation = await db.Locations
                .FirstOrDefaultAsync(loc => loc.WarehouseId == transfer.DestinationWarehouseId && (loc.Code == "R-01-01" || loc.Type == Domain.Warehouses.LocationType.Receiving || loc.StorageType == "Receiving"), ct)
                ?? await db.Locations.FirstOrDefaultAsync(loc => loc.WarehouseId == transfer.DestinationWarehouseId, ct);

            if (dockLocation != null)
            {
                var apptCount = await db.InboundAppointments.CountAsync(ct);
                var apptNumber = $"APP-TR-{DateTime.UtcNow:yyyyMMdd}-{apptCount + 1:D4}";
                var totalQty = (int)transfer.TotalQuantity;

                var appt = new InboundAppointment(
                    apptNumber,
                    asn.Id,
                    transfer.DestinationWarehouseId,
                    dockLocation.Id,
                    DateTime.UtcNow.AddHours(2),
                    DateTime.UtcNow.AddHours(4),
                    carrierName,
                    "سائق الأسطول المبرد الداخلي",
                    null,
                    Math.Max(1, totalQty / 50),
                    Math.Max(1, totalQty),
                    "فريق الاستلام المستودعي",
                    $"موعد تفريغ رصيف مجدول لشحنة التحويل المستودعي {transfer.TransferNumber}");

                db.InboundAppointments.Add(appt);
                await db.SaveChangesAsync(ct);
            }
        }
        catch
        {
            // Non-blocking safeguard
        }
    }
}
