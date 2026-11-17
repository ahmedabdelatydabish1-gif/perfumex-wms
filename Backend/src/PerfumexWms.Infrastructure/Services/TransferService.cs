using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Tasks;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Tasks;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class TransferService(
    AppDbContext db,
    IStockPostingService stockPostingService,
    ICurrentUser currentUser) : ITransferService
{
    public async Task<InternalTransferDto> RelocateStockAsync(CreateInternalTransferRequest request, CancellationToken ct = default)
    {
        var sourceLoc = await db.Locations.FindAsync([request.SourceLocationId], ct)
            ?? throw new AppException("source_location_not_found", "Source location not found.", 404);

        var destLoc = await db.Locations.FindAsync([request.DestinationLocationId], ct)
            ?? throw new AppException("dest_location_not_found", "Destination location not found.", 404);

        var count = await db.InternalTransfers.CountAsync(ct);
        var transferNumber = $"REL-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D5}";

        var transfer = new InternalTransfer(
            transferNumber,
            request.WarehouseId,
            request.SourceLocationId,
            request.DestinationLocationId,
            request.ItemId,
            request.Quantity,
            request.UomId,
            request.ReasonCode ?? "Relocation",
            currentUser.Id != Guid.Empty ? currentUser.Id : null);

        // P10-12: Total stock in warehouse unchanged, stock movement ledger entry written
        var availableStatus = await db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "Available" || s.IsAvailableForSale, ct)
            ?? await db.StockStatuses.FirstAsync(ct);

        var condition = await db.ProductConditions.FirstOrDefaultAsync(c => c.Code == "Good" || c.IsActive, ct)
            ?? await db.ProductConditions.FirstAsync(ct);

        var postRes = await stockPostingService.PostTransactionAsync(new PostStockRequest(
            request.WarehouseId,
            StockTransactionType.Transfer,
            transferNumber,
            [
                new PostStockItemRequest(
                    request.ItemId,
                    null,
                    null,
                    null,
                    availableStatus.Id,
                    condition.Id,
                    request.UomId,
                    request.Quantity,
                    request.SourceLocationId,
                    request.DestinationLocationId,
                    Notes: $"Relocation from {sourceLoc.Barcode} to {destLoc.Barcode}")
            ],
            Reason: request.ReasonCode ?? "Relocation"), ct);

        transfer.MarkCompleted(currentUser.Id != Guid.Empty ? currentUser.Id : Guid.NewGuid(), postRes.TransactionId);

        db.InternalTransfers.Add(transfer);
        await db.SaveChangesAsync(ct);

        return new InternalTransferDto(
            transfer.Id,
            transfer.TransferNumber,
            transfer.WarehouseId,
            transfer.SourceLocationId,
            sourceLoc.Barcode,
            transfer.DestinationLocationId,
            destLoc.Barcode,
            transfer.ItemId,
            "SKU",
            "Item",
            transfer.Quantity,
            transfer.Status,
            transfer.ReasonCode,
            transfer.PostedStockTransactionId);
    }

    public async Task<IReadOnlyList<InternalTransferDto>> GetInternalTransfersAsync(Guid warehouseId, CancellationToken ct = default)
    {
        var list = await db.InternalTransfers.Where(t => t.WarehouseId == warehouseId).ToListAsync(ct);
        return list.Select(t => new InternalTransferDto(
            t.Id,
            t.TransferNumber,
            t.WarehouseId,
            t.SourceLocationId,
            "SRC",
            t.DestinationLocationId,
            "DEST",
            t.ItemId,
            "SKU",
            "Item",
            t.Quantity,
            t.Status,
            t.ReasonCode,
            t.PostedStockTransactionId)).ToList();
    }

    public async Task<InterWarehouseTransferDto> CreateTransferAsync(CreateInterWarehouseTransferRequest request, CancellationToken ct = default)
    {
        var count = await db.InterWarehouseTransfers.CountAsync(ct);
        var transferNumber = $"IWT-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D5}";

        var transfer = new InterWarehouseTransfer(
            transferNumber,
            request.SourceWarehouseId,
            request.DestinationWarehouseId,
            request.Notes);

        foreach (var l in request.Lines)
        {
            transfer.AddLine(l.ItemId, l.Quantity, l.UomId, l.BatchId, l.SerialId);
        }

        db.InterWarehouseTransfers.Add(transfer);
        await db.SaveChangesAsync(ct);

        return MapTransferToDto(transfer);
    }

    public async Task<InterWarehouseTransferDto> ApproveTransferAsync(Guid transferId, CancellationToken ct = default)
    {
        var transfer = await db.InterWarehouseTransfers.Include(t => t.Lines).FirstOrDefaultAsync(t => t.Id == transferId, ct)
            ?? throw new AppException("transfer_not_found", "Transfer not found.", 404);

        transfer.Approve(currentUser.Id != Guid.Empty ? currentUser.Id : Guid.NewGuid());
        await db.SaveChangesAsync(ct);

        return MapTransferToDto(transfer);
    }

    public async Task<InterWarehouseTransferDto> DispatchTransferAsync(Guid transferId, string? carrier, string? tracking, CancellationToken ct = default)
    {
        var transfer = await db.InterWarehouseTransfers.Include(t => t.Lines).FirstOrDefaultAsync(t => t.Id == transferId, ct)
            ?? throw new AppException("transfer_not_found", "Transfer not found.", 404);

        if (transfer.Status != "Approved" && transfer.Status != "Picking")
        {
            throw new AppException("invalid_transfer_status", $"Transfer must be Approved or Picking to dispatch. Current: {transfer.Status}", 400);
        }

        // Post Issue transaction from source warehouse (P10-15)
        var sourceLoc = await db.Locations.FirstOrDefaultAsync(l => l.WarehouseId == transfer.SourceWarehouseId, ct)
            ?? throw new AppException("no_locations", "Source warehouse has no locations.", 400);

        var status = await db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "Available" || s.IsAvailableForSale, ct)
            ?? await db.StockStatuses.FirstAsync(ct);

        var condition = await db.ProductConditions.FirstAsync(ct);

        var postRes = await stockPostingService.PostTransactionAsync(new PostStockRequest(
            transfer.SourceWarehouseId,
            StockTransactionType.Issue,
            transfer.TransferNumber,
            transfer.Lines.Select(l => new PostStockItemRequest(
                l.ItemId,
                null,
                l.BatchId,
                l.SerialId,
                status.Id,
                condition.Id,
                l.UomId,
                l.RequestedQuantity,
                sourceLoc.Id,
                null,
                Notes: $"Dispatched for IWT {transfer.TransferNumber}")).ToList(),
            Reason: "InterWarehouseTransfer"), ct);

        transfer.Dispatch(carrier, tracking, postRes.TransactionId);
        await db.SaveChangesAsync(ct);

        return MapTransferToDto(transfer);
    }

    public async Task<InterWarehouseTransferDto> ReceiveTransferLineAsync(ReceiveTransferScanRequest request, CancellationToken ct = default)
    {
        var transfer = await db.InterWarehouseTransfers
            .Include(t => t.Lines)
            .Include(t => t.Variances)
            .FirstOrDefaultAsync(t => t.Id == request.InterWarehouseTransferId, ct)
            ?? throw new AppException("transfer_not_found", "Transfer not found.", 404);

        var line = transfer.Lines.FirstOrDefault(l => l.Id == request.TransferLineId)
            ?? throw new AppException("transfer_line_not_found", "Transfer line not found.", 404);

        line.RecordReceived(request.ReceivedQuantity);

        // P10-16: Compare shipped vs received, open Transfer Variance, never post missing quantity
        if (line.ReceivedQuantity < line.ShippedQuantity)
        {
            var variance = new TransferVariance(transfer.Id, line.Id, line.ItemId, line.ShippedQuantity, line.ReceivedQuantity);
            transfer.Variances.Add(variance);
        }

        // Post stock receipt ONLY for actually received quantity (P10-16)
        if (request.ReceivedQuantity > 0)
        {
            var status = await db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "Available" || s.IsAvailableForSale, ct)
                ?? await db.StockStatuses.FirstAsync(ct);
            var condition = await db.ProductConditions.FirstAsync(ct);

            await stockPostingService.PostTransactionAsync(new PostStockRequest(
                transfer.DestinationWarehouseId,
                StockTransactionType.Receipt,
                transfer.TransferNumber,
                [
                    new PostStockItemRequest(
                        line.ItemId,
                        null,
                        line.BatchId,
                        line.SerialId,
                        status.Id,
                        condition.Id,
                        line.UomId,
                        request.ReceivedQuantity,
                        null,
                        request.DestinationLocationId,
                        Notes: $"Received IWT {transfer.TransferNumber}")
                ],
                Reason: "InterWarehouseTransferReceipt"), ct);
        }

        var hasVariances = transfer.Variances.Any(v => v.InvestigationStatus != "Resolved" && v.InvestigationStatus != "ExceptionApproved");
        transfer.MarkReceived(hasVariances, null);

        await db.SaveChangesAsync(ct);
        return MapTransferToDto(transfer);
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

        return MapTransferToDto(transfer);
    }

    public async Task<InterWarehouseTransferDto> CloseTransferAsync(Guid transferId, CancellationToken ct = default)
    {
        var transfer = await db.InterWarehouseTransfers
            .Include(t => t.Lines)
            .Include(t => t.Variances)
            .FirstOrDefaultAsync(t => t.Id == transferId, ct)
            ?? throw new AppException("transfer_not_found", "Transfer not found.", 404);

        // P10-17: In-transit reconciliation blocks closing until variances resolved or exception approved
        var unresolvedVariances = transfer.Variances
            .Where(v => v.InvestigationStatus != "Resolved" && v.InvestigationStatus != "ExceptionApproved" && v.InvestigationStatus != "LostConfirmed")
            .ToList();

        if (unresolvedVariances.Count > 0)
        {
            throw new AppException("cannot_close_transfer_with_unresolved_variances",
                $"Cannot close transfer {transfer.TransferNumber}: {unresolvedVariances.Count} variance(s) remain open or under investigation.", 409);
        }

        transfer.Close("All items received and variances reconciled.");
        await db.SaveChangesAsync(ct);

        return MapTransferToDto(transfer);
    }

    public async Task<InterWarehouseTransferDto> GetTransferByIdAsync(Guid id, CancellationToken ct = default)
    {
        var transfer = await db.InterWarehouseTransfers
            .Include(t => t.Lines)
            .Include(t => t.Variances)
            .FirstOrDefaultAsync(t => t.Id == id, ct)
            ?? throw new AppException("transfer_not_found", "Transfer not found.", 404);

        return MapTransferToDto(transfer);
    }

    public async Task<IReadOnlyList<InterWarehouseTransferDto>> GetTransfersAsync(Guid? sourceWarehouseId, Guid? destinationWarehouseId, string? status, CancellationToken ct = default)
    {
        var query = db.InterWarehouseTransfers
            .Include(t => t.Lines)
            .Include(t => t.Variances)
            .AsQueryable();

        if (sourceWarehouseId.HasValue) query = query.Where(t => t.SourceWarehouseId == sourceWarehouseId.Value);
        if (destinationWarehouseId.HasValue) query = query.Where(t => t.DestinationWarehouseId == destinationWarehouseId.Value);
        if (!string.IsNullOrEmpty(status)) query = query.Where(t => t.Status == status);

        var list = await query.ToListAsync(ct);
        return list.Select(MapTransferToDto).ToList();
    }

    private static InterWarehouseTransferDto MapTransferToDto(InterWarehouseTransfer t) => new(
        t.Id,
        t.TransferNumber,
        t.SourceWarehouseId,
        "Source Warehouse",
        t.DestinationWarehouseId,
        "Destination Warehouse",
        t.Status,
        t.ShippingCarrier,
        t.TrackingNumber,
        t.ShippedAt,
        t.ReceivedAt,
        t.ClosedAt,
        t.Lines.Select(l => new TransferLineDto(
            l.Id,
            l.ItemId,
            "SKU",
            "Item",
            l.RequestedQuantity,
            l.ShippedQuantity,
            l.ReceivedQuantity,
            l.Status)).ToList(),
        t.Variances.Select(v => new TransferVarianceDto(
            v.Id,
            v.TransferLineId,
            v.ItemId,
            "SKU",
            v.ShippedQuantity,
            v.ReceivedQuantity,
            v.VarianceQuantity,
            v.InvestigationStatus,
            v.RootCause,
            v.ResolutionNotes)).ToList());
}
