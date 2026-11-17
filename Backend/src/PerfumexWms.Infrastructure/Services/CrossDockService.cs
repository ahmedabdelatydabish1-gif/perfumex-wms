using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class CrossDockService : ICrossDockService
{
    private readonly AppDbContext _db;

    public CrossDockService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<CrossDockOrderDto> CreateCrossDockOrderAsync(CreateCrossDockRequest request, CancellationToken cancellationToken = default)
    {
        var count = await _db.CrossDockOrders.CountAsync(cancellationToken);
        var number = $"XDOCK-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D4}";

        var crossDock = new CrossDockOrder(
            number,
            request.GrnId,
            request.SalesOrderId,
            request.ItemId,
            request.Quantity,
            request.UomId,
            request.StagingLocationId,
            request.RequiresQcPass,
            request.Notes);

        _db.CrossDockOrders.Add(crossDock);
        await _db.SaveChangesAsync(cancellationToken);

        return await MapDto(crossDock, cancellationToken);
    }

    public async Task<IReadOnlyList<CrossDockOrderDto>> GetCrossDockOrdersAsync(Guid? grnId = null, CancellationToken cancellationToken = default)
    {
        var query = _db.CrossDockOrders.AsQueryable();
        if (grnId.HasValue && grnId != Guid.Empty) query = query.Where(x => x.GrnId == grnId);

        var list = await query.OrderByDescending(x => x.CreatedAt).ToListAsync(cancellationToken);
        var dtos = new List<CrossDockOrderDto>();
        foreach (var x in list)
        {
            dtos.Add(await MapDto(x, cancellationToken));
        }
        return dtos;
    }

    public async Task<CrossDockOrderDto> PassQcAsync(Guid crossDockId, CancellationToken cancellationToken = default)
    {
        var xd = await _db.CrossDockOrders.FirstOrDefaultAsync(x => x.Id == crossDockId, cancellationToken)
            ?? throw new AppException("crossdock_not_found", "Cross dock order not found.", 404);

        xd.PassQc();
        await _db.SaveChangesAsync(cancellationToken);

        return await MapDto(xd, cancellationToken);
    }

    public async Task<CrossDockOrderDto> MarkStagedAsync(Guid crossDockId, CancellationToken cancellationToken = default)
    {
        var xd = await _db.CrossDockOrders.FirstOrDefaultAsync(x => x.Id == crossDockId, cancellationToken)
            ?? throw new AppException("crossdock_not_found", "Cross dock order not found.", 404);

        if (xd.RequiresQcPass && !xd.QcPassed)
        {
            throw new AppException("crossdock_qc_pending", "Cannot stage cross-dock order before QC inspection is passed.", 400);
        }

        xd.MarkStaged();
        await _db.SaveChangesAsync(cancellationToken);

        return await MapDto(xd, cancellationToken);
    }

    private async Task<CrossDockOrderDto> MapDto(CrossDockOrder x, CancellationToken ct)
    {
        var grn = await _db.Grns.FirstOrDefaultAsync(g => g.Id == x.GrnId, ct);
        var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == x.ItemId, ct);
        var uom = await _db.Uoms.FirstOrDefaultAsync(u => u.Id == x.UomId, ct);
        var loc = await _db.Locations.FirstOrDefaultAsync(l => l.Id == x.StagingLocationId, ct);

        return new CrossDockOrderDto(
            x.Id, x.CrossDockNumber, x.GrnId, grn?.GrnNumber, x.SalesOrderId,
            x.ItemId, item?.Sku, item?.NameEn, x.Quantity, x.UomId, uom?.Code,
            x.StagingLocationId, loc?.Barcode, x.RequiresQcPass, x.QcPassed,
            x.Status, x.Notes);
    }
}
