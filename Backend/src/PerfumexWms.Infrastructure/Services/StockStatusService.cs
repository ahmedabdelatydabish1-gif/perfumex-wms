using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class StockStatusService(
    AppDbContext db,
    ICurrentUser currentUser,
    IStockPostingService stockPosting) : IStockStatusService
{
    public async Task<StockStatusChangeRequestDto> RequestStatusChangeAsync(CreateStockStatusChangeRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);
        if (string.IsNullOrWhiteSpace(request.Reason))
            throw new AppException("reason_required", "Mandatory reason must be provided to change stock status.", 400);

        var balance = await db.StockBalances
            .Include(b => b.Item)
            .Include(b => b.StockStatus)
            .FirstOrDefaultAsync(b => b.Id == request.StockBalanceId, cancellationToken)
            ?? throw new AppException("balance_not_found", "Stock balance not found.", 404);

        var targetStatus = await db.StockStatuses.FirstOrDefaultAsync(s => s.Id == request.ToStockStatusId, cancellationToken)
            ?? throw new AppException("target_status_not_found", "Target stock status not found.", 404);

        // Require approval if releasing from Quarantined, Damaged or Rejected
        bool requiresApproval = balance.StockStatus.Code == StockStatus.Quarantined ||
                                balance.StockStatus.Code == StockStatus.Damaged ||
                                balance.StockStatus.Code == StockStatus.Rejected;

        var changeReq = new StockStatusChangeRequest(
            balance.Id,
            balance.ItemId,
            balance.WarehouseId,
            balance.LocationId,
            balance.StockStatusId,
            request.ToStockStatusId,
            request.Quantity,
            request.Reason,
            balance.BatchId,
            balance.SerialId,
            requiresApproval,
            currentUser.UserId,
            request.Notes);

        db.StockStatusChangeRequests.Add(changeReq);
        await db.SaveChangesAsync(cancellationToken);

        // If approval is not required, immediately execute change
        if (!requiresApproval)
        {
            await ExecuteChangeAsync(changeReq, cancellationToken);
        }

        return await GetRequestDtoAsync(changeReq.Id, cancellationToken);
    }

    public async Task<StockStatusChangeRequestDto> ApproveOrRejectStatusChangeAsync(Guid requestId, ApproveStockStatusRequest request, CancellationToken cancellationToken = default)
    {
        var req = await db.StockStatusChangeRequests.FirstOrDefaultAsync(r => r.Id == requestId, cancellationToken)
            ?? throw new AppException("request_not_found", "Status change request not found.", 404);

        if (req.ApprovalStatus != "Pending")
            throw new AppException("request_already_processed", $"Request is already {req.ApprovalStatus}.", 400);

        if (request.Approve)
        {
            req.Approve(currentUser.UserId ?? "APPROVER");
            await ExecuteChangeAsync(req, cancellationToken);
        }
        else
        {
            req.Reject(currentUser.UserId ?? "APPROVER", request.RejectionReason ?? "Rejected by manager.");
        }

        await db.SaveChangesAsync(cancellationToken);
        return await GetRequestDtoAsync(req.Id, cancellationToken);
    }

    private async Task ExecuteChangeAsync(StockStatusChangeRequest req, CancellationToken cancellationToken)
    {
        var balance = await db.StockBalances.FirstOrDefaultAsync(b => b.Id == req.StockBalanceId, cancellationToken)
            ?? throw new AppException("balance_not_found", "Stock balance not found.", 404);

        var post = new PostStockRequest(
            $"STS-{req.Id.ToString()[..8]}-{DateTime.UtcNow:yyyyMMddHHmmss}",
            "StatusChange",
            "StockStatusChangeRequest",
            req.Id.ToString(),
            Reason: req.Reason,
            ApprovalRef: req.ApprovedBy,
            Items:
            [
                new PostStockItemRequest(
                    req.ItemId,
                    req.Quantity,
                    balance.UomId,
                    FromWarehouseId: req.WarehouseId,
                    ToWarehouseId: req.WarehouseId,
                    FromLocationId: req.LocationId,
                    ToLocationId: req.LocationId,
                    FromStockStatusId: req.FromStockStatusId,
                    ToStockStatusId: req.ToStockStatusId,
                    BatchId: req.BatchId,
                    SerialId: req.SerialId,
                    Reason: req.Reason)
            ]);

        await stockPosting.PostTransactionAsync(post, cancellationToken);
        req.MarkExecuted();
    }

    public async Task<IReadOnlyList<QuarantineStockDto>> GetQuarantineStockAsync(Guid? warehouseId = null, CancellationToken cancellationToken = default)
    {
        var quarantineStatus = await db.StockStatuses.FirstOrDefaultAsync(s => s.Code == StockStatus.Quarantined, cancellationToken);
        if (quarantineStatus == null) return [];

        var query = db.StockBalances
            .AsNoTracking()
            .Include(b => b.Item)
            .Include(b => b.Warehouse)
            .Include(b => b.Location)
            .Include(b => b.Batch)
            .Include(b => b.Uom)
            .Where(b => b.StockStatusId == quarantineStatus.Id && b.Quantity > 0);

        if (warehouseId.HasValue)
            query = query.Where(b => b.WarehouseId == warehouseId.Value);

        var list = await query.ToListAsync(cancellationToken);

        return list.Select(b => new QuarantineStockDto(
            b.Id,
            b.ItemId,
            b.Item?.Sku ?? string.Empty,
            b.Item?.NameEn ?? string.Empty,
            b.WarehouseId,
            b.Warehouse?.Name ?? string.Empty,
            b.LocationId,
            b.Location?.Barcode ?? string.Empty,
            b.BatchId,
            b.Batch?.Number,
            b.Batch?.ExpiryDate,
            b.Quantity,
            b.UomId,
            b.Uom?.Code ?? string.Empty,
            "Under quarantine inspection",
            b.CreatedAt)).ToList();
    }

    private async Task<StockStatusChangeRequestDto> GetRequestDtoAsync(Guid id, CancellationToken cancellationToken)
    {
        var r = await db.StockStatusChangeRequests
            .Include(x => x.Item)
            .Include(x => x.Warehouse)
            .Include(x => x.Location)
            .Include(x => x.Batch)
            .Include(x => x.Serial)
            .Include(x => x.FromStockStatus)
            .Include(x => x.ToStockStatus)
            .SingleAsync(x => x.Id == id, cancellationToken);

        return new StockStatusChangeRequestDto(
            r.Id,
            r.StockBalanceId,
            r.ItemId,
            r.Item?.Sku ?? string.Empty,
            r.Item?.NameEn ?? string.Empty,
            r.WarehouseId,
            r.Warehouse?.Name ?? string.Empty,
            r.LocationId,
            r.Location?.Barcode ?? string.Empty,
            r.BatchId,
            r.Batch?.Number,
            r.SerialId,
            r.Serial?.Number,
            r.FromStockStatusId,
            r.FromStockStatus?.Name ?? string.Empty,
            r.ToStockStatusId,
            r.ToStockStatus?.Name ?? string.Empty,
            r.Quantity,
            r.Reason,
            r.RequiresApproval,
            r.ApprovalStatus,
            r.RequestedBy,
            r.RequestedAt,
            r.ApprovedBy,
            r.ApprovedAt,
            r.RejectionReason,
            r.Notes);
    }
}
