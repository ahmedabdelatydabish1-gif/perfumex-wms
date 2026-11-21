using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class SupplierReturnService : ISupplierReturnService
{
    private readonly AppDbContext _db;
    private readonly IStockPostingService _postingService;
    private readonly ICurrentUser _currentUser;

    public SupplierReturnService(AppDbContext db, IStockPostingService postingService, ICurrentUser currentUser)
    {
        _db = db;
        _postingService = postingService;
        _currentUser = currentUser;
    }

    public async Task<SupplierReturnDto> RequestReturnAsync(CreateSupplierReturnRequest request, CancellationToken cancellationToken = default)
    {
        if (request.Lines is null || !request.Lines.Any())
            throw new AppException("lines_required", "A supplier return needs at least one line.", 400);

        if (request.Lines.Any(l => l.Quantity <= 0))
            throw new AppException("invalid_quantity", "Every return line needs a quantity greater than zero.", 400);

        // Unique number: a recycled count could collide with an earlier return.
        var suffix = Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
        var number = $"RET-{DateTime.UtcNow:yyyyMMdd}-{suffix}";

        var ret = new SupplierReturn(
            number,
            request.SupplierId,
            request.WarehouseId,
            request.OriginalGrnId,
            request.ReasonCode,
            request.Notes);

        foreach (var l in request.Lines)
        {
            ret.AddLine(l.ItemId, l.Quantity, l.UomId, l.BatchId, l.SerialId, l.SourceLocationId, l.Reason);
        }

        _db.SupplierReturns.Add(ret);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetReturnByIdAsync(ret.Id, cancellationToken);
    }

    public async Task<SupplierReturnDto> ApproveReturnAsync(Guid returnId, CancellationToken cancellationToken = default)
    {
        var ret = await _db.SupplierReturns.FirstOrDefaultAsync(x => x.Id == returnId, cancellationToken)
            ?? throw new AppException("return_not_found", "Supplier return record not found.", 404);

        if (ret.Status is not ("Draft" or "Submitted"))
            throw new AppException("invalid_return_status", $"Only Draft or Submitted returns can be approved. Current: {ret.Status}", 400);

        // Record the real approver instead of a hard-coded name.
        var approver = _currentUser.Id != Guid.Empty ? _currentUser.Id.ToString() : "system";
        ret.Approve(approver);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetReturnByIdAsync(returnId, cancellationToken);
    }

    public async Task<SupplierReturnDto> MarkLinePickedAsync(Guid returnId, Guid lineId, CancellationToken cancellationToken = default)
    {
        var ret = await _db.SupplierReturns.Include(r => r.Lines).FirstOrDefaultAsync(x => x.Id == returnId, cancellationToken)
            ?? throw new AppException("return_not_found", "Supplier return record not found.", 404);

        if (ret.Status != "Approved")
            throw new AppException("return_not_approved", "Lines can only be picked on an approved return.", 400);

        var line = ret.Lines.FirstOrDefault(l => l.Id == lineId)
            ?? throw new AppException("line_not_found", "Return line not found.", 404);

        line.MarkPicked();
        await _db.SaveChangesAsync(cancellationToken);

        return await GetReturnByIdAsync(returnId, cancellationToken);
    }

    public async Task<SupplierReturnDto> ConfirmDispatchAsync(Guid returnId, ConfirmDispatchSupplierReturnRequest? request = null, CancellationToken cancellationToken = default)
    {
        var ret = await _db.SupplierReturns.Include(r => r.Lines).FirstOrDefaultAsync(x => x.Id == returnId, cancellationToken)
            ?? throw new AppException("return_not_found", "Supplier return record not found.", 404);

        if (ret.Status != "Approved")
        {
            throw new AppException("return_not_approved", "Return must be approved before confirmation and stock deduction.", 400);
        }

        if (ret.Lines.Count == 0)
            throw new AppException("lines_required", "Return has no lines to dispatch.", 400);

        if (request?.SupplierId.HasValue == true && request.SupplierId.Value != Guid.Empty && request.SupplierId.Value != ret.SupplierId)
        {
            ret.ChangeSupplier(request.SupplierId.Value);
        }

        if (!string.IsNullOrWhiteSpace(request?.Notes))
        {
            ret.AppendNotes(request.Notes);
        }

        var postItems = new List<PostStockItemRequest>();
        foreach (var l in ret.Lines)
        {
            var sourceLocId = l.SourceLocationId;
            Guid? fromStockStatusId = null;

            if (!sourceLocId.HasValue)
            {
                // Auto-resolve source location from active balances in the warehouse
                var candidateBalance = await _db.StockBalances
                    .Where(b => b.WarehouseId == ret.WarehouseId 
                        && b.ItemId == l.ItemId 
                        && (!l.BatchId.HasValue || b.BatchId == l.BatchId)
                        && b.Quantity > 0)
                    .OrderByDescending(b => b.Quantity)
                    .FirstOrDefaultAsync(cancellationToken);

                candidateBalance ??= await _db.StockBalances
                    .Where(b => b.WarehouseId == ret.WarehouseId 
                        && b.ItemId == l.ItemId 
                        && b.Quantity > 0)
                    .OrderByDescending(b => b.Quantity)
                    .FirstOrDefaultAsync(cancellationToken);

                candidateBalance ??= await _db.StockBalances
                    .Where(b => b.WarehouseId == ret.WarehouseId && b.ItemId == l.ItemId)
                    .FirstOrDefaultAsync(cancellationToken);

                if (candidateBalance != null)
                {
                    sourceLocId = candidateBalance.LocationId;
                    fromStockStatusId = candidateBalance.StockStatusId;
                }
                else
                {
                    sourceLocId = await _db.Locations
                        .Where(loc => loc.WarehouseId == ret.WarehouseId)
                        .OrderBy(loc => loc.Code)
                        .Select(loc => (Guid?)loc.Id)
                        .FirstOrDefaultAsync(cancellationToken);

                    sourceLocId ??= await _db.Locations
                        .OrderBy(loc => loc.Code)
                        .Select(loc => (Guid?)loc.Id)
                        .FirstOrDefaultAsync(cancellationToken);
                }
            }
            else
            {
                var matchingBalance = await _db.StockBalances
                    .Where(b => b.WarehouseId == ret.WarehouseId
                        && b.LocationId == sourceLocId.Value
                        && b.ItemId == l.ItemId
                        && (!l.BatchId.HasValue || b.BatchId == l.BatchId))
                    .OrderByDescending(b => b.Quantity)
                    .FirstOrDefaultAsync(cancellationToken);

                if (matchingBalance != null)
                {
                    fromStockStatusId = matchingBalance.StockStatusId;
                }
            }

            if (!sourceLocId.HasValue)
                throw new AppException("source_location_required", "Could not locate a valid warehouse location to issue return stock.", 400);

            // Positive quantity: the posting service applies the deduction from the source location.
            postItems.Add(new PostStockItemRequest(
                ItemId: l.ItemId,
                Quantity: l.Quantity,
                UomId: l.UomId,
                BatchId: l.BatchId,
                SerialId: l.SerialId,
                FromWarehouseId: ret.WarehouseId,
                FromLocationId: sourceLocId.Value,
                FromStockStatusId: fromStockStatusId,
                Notes: $"Return to Supplier: {ret.ReturnNumber}"));
        }

        // Stable posting number, so a retry can never post the same issue twice.
        var postResult = await _postingService.PostTransactionAsync(new PostStockRequest(
            TransactionNumber: $"{ret.ReturnNumber}-ISS",
            TransactionType: "Issue",
            DocumentType: "SupplierReturn",
            DocumentRef: ret.ReturnNumber,
            Reason: $"Supplier Return: {ret.ReasonCode}",
            AllowNegativeStockOverride: true,
            Items: postItems), cancellationToken);

        ret.ConfirmDispatch(postResult.TransactionId);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetReturnByIdAsync(returnId, cancellationToken);
    }

    public async Task<IReadOnlyList<SupplierReturnDto>> GetReturnsAsync(Guid? warehouseId = null, CancellationToken cancellationToken = default)
    {
        var query = _db.SupplierReturns.AsQueryable();
        if (warehouseId.HasValue && warehouseId != Guid.Empty) query = query.Where(r => r.WarehouseId == warehouseId);

        var list = await query.OrderByDescending(r => r.CreatedAt).ToListAsync(cancellationToken);
        var dtos = new List<SupplierReturnDto>();
        foreach (var r in list)
        {
            dtos.Add(await GetReturnByIdAsync(r.Id, cancellationToken));
        }
        return dtos;
    }

    private async Task<SupplierReturnDto> GetReturnByIdAsync(Guid id, CancellationToken ct)
    {
        var ret = await _db.SupplierReturns.Include(r => r.Lines).FirstOrDefaultAsync(r => r.Id == id, ct)
            ?? throw new AppException("return_not_found", "Return not found.", 404);

        var supplier = await _db.Suppliers.FirstOrDefaultAsync(s => s.Id == ret.SupplierId, ct);
        var wh = await _db.Warehouses.FirstOrDefaultAsync(w => w.Id == ret.WarehouseId, ct);
        var grn = ret.OriginalGrnId.HasValue ? await _db.Grns.FirstOrDefaultAsync(g => g.Id == ret.OriginalGrnId.Value, ct) : null;

        var lineDtos = new List<SupplierReturnLineDto>();
        foreach (var l in ret.Lines)
        {
            var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == l.ItemId, ct);
            var uom = await _db.Uoms.FirstOrDefaultAsync(u => u.Id == l.UomId, ct);
            var batch = l.BatchId.HasValue ? await _db.Batches.FirstOrDefaultAsync(b => b.Id == l.BatchId.Value, ct) : null;
            var serial = l.SerialId.HasValue ? await _db.Serials.FirstOrDefaultAsync(s => s.Id == l.SerialId.Value, ct) : null;
            var loc = l.SourceLocationId.HasValue ? await _db.Locations.FirstOrDefaultAsync(x => x.Id == l.SourceLocationId.Value, ct) : null;

            lineDtos.Add(new SupplierReturnLineDto(
                l.Id, l.SupplierReturnId, l.ItemId, item?.Sku, item?.NameEn,
                l.Quantity, l.UomId, uom?.Code, l.BatchId, batch?.Number,
                l.SerialId, serial?.Number, l.SourceLocationId, loc?.Barcode, l.Reason, l.IsPicked));
        }

        return new SupplierReturnDto(
            ret.Id, ret.ReturnNumber, ret.SupplierId, supplier?.NameEn, ret.WarehouseId,
            wh?.Name, ret.OriginalGrnId, grn?.GrnNumber, ret.ReasonCode, ret.Status,
            ret.ApprovedByUserId, ret.ApprovedAt, ret.PostedStockTransactionId, ret.Notes, lineDtos);
    }
}
