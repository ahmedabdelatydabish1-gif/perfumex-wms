using Microsoft.EntityFrameworkCore;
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

    public SupplierReturnService(AppDbContext db, IStockPostingService postingService)
    {
        _db = db;
        _postingService = postingService;
    }

    public async Task<SupplierReturnDto> RequestReturnAsync(CreateSupplierReturnRequest request, CancellationToken cancellationToken = default)
    {
        var count = await _db.SupplierReturns.CountAsync(cancellationToken);
        var number = $"RET-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D4}";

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

        ret.Approve("Manager");
        await _db.SaveChangesAsync(cancellationToken);

        return await GetReturnByIdAsync(returnId, cancellationToken);
    }

    public async Task<SupplierReturnDto> MarkLinePickedAsync(Guid returnId, Guid lineId, CancellationToken cancellationToken = default)
    {
        var ret = await _db.SupplierReturns.Include(r => r.Lines).FirstOrDefaultAsync(x => x.Id == returnId, cancellationToken)
            ?? throw new AppException("return_not_found", "Supplier return record not found.", 404);

        var line = ret.Lines.FirstOrDefault(l => l.Id == lineId)
            ?? throw new AppException("line_not_found", "Return line not found.", 404);

        line.MarkPicked();
        await _db.SaveChangesAsync(cancellationToken);

        return await GetReturnByIdAsync(returnId, cancellationToken);
    }

    public async Task<SupplierReturnDto> ConfirmDispatchAsync(Guid returnId, CancellationToken cancellationToken = default)
    {
        var ret = await _db.SupplierReturns.Include(r => r.Lines).FirstOrDefaultAsync(x => x.Id == returnId, cancellationToken)
            ?? throw new AppException("return_not_found", "Supplier return record not found.", 404);

        if (ret.Status != "Approved")
        {
            throw new AppException("return_not_approved", "Return must be approved before confirmation and stock deduction.", 400);
        }

        var postItems = new List<PostStockItemRequest>();
        foreach (var l in ret.Lines)
        {
            postItems.Add(new PostStockItemRequest(
                l.ItemId,
                l.SourceLocationId ?? Guid.Empty,
                -l.Quantity, // Negative delta for issue/return
                l.UomId,
                null,
                l.BatchId,
                l.SerialId,
                notes: $"Return to Supplier: {ret.ReturnNumber}"));
        }

        var postResult = await _postingService.PostTransactionAsync(new PostStockTransactionRequest(
            ret.WarehouseId,
            "Issue",
            ret.ReturnNumber,
            postItems,
            reason: $"Supplier Return: {ret.ReasonCode}",
            approvalRef: ret.ApprovedByUserId), cancellationToken);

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
