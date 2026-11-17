using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.PerfumeOps;
using PerfumexWms.Domain.PerfumeOps;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class DecantingService : IDecantingService
{
    private readonly AppDbContext _db;

    public DecantingService(AppDbContext db) => _db = db;

    public async Task<DecantingDto> CreateOrderAsync(CreateDecantingOrderRequest req, CancellationToken ct = default)
    {
        var order = new DecantingOrder
        {
            WarehouseId = req.WarehouseId,
            OrderNumber = $"DEC-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            SourceItemId = req.SourceItemId,
            SourceBatchId = req.SourceBatchId,
            SourceLocationId = req.SourceLocationId,
            PlannedSourceVolumeMl = req.PlannedVolumeMl,
            TargetDecantSkuId = req.TargetDecantSkuId,
            BottleSizeMl = req.BottleSizeMl,
            PlannedOutputBottles = req.PlannedOutputBottles,
            Status = DecantingStatus.Draft
        };

        foreach (var m in req.PackagingMaterials)
        {
            order.PackagingMaterialLines.Add(new DecantingLine
            {
                MaterialItemId = m.ItemId,
                MaterialType = m.MaterialType,
                RequiredQuantity = m.Quantity,
                ReservedQuantity = m.Quantity
            });
        }

        _db.Set<DecantingOrder>().Add(order);
        await _db.SaveChangesAsync(ct);
        return MapToDto(order);
    }

    public async Task<DecantingDto> ReserveMaterialsAsync(Guid orderId, CancellationToken ct = default)
    {
        var order = await _db.Set<DecantingOrder>().Include(o => o.PackagingMaterialLines).FirstOrDefaultAsync(o => o.Id == orderId, ct);
        if (order == null) throw new KeyNotFoundException("Decanting order not found");
        order.Status = DecantingStatus.Reserved;
        await _db.SaveChangesAsync(ct);
        return MapToDto(order);
    }

    public async Task<DecantingDto> RecordExecutionAsync(Guid orderId, RecordActualDecantingRequest req, CancellationToken ct = default)
    {
        var order = await _db.Set<DecantingOrder>().FirstOrDefaultAsync(o => o.Id == orderId, ct);
        if (order == null) throw new KeyNotFoundException("Decanting order not found");

        order.ActualSourceVolumeUsedMl = req.ActualUsedVolumeMl;
        order.ActualOutputBottles = req.ActualOutputBottles;
        order.ActualLossMl = req.ActualLossMl;
        order.ActualLossPercentage = req.ActualUsedVolumeMl > 0 ? (req.ActualLossMl / req.ActualUsedVolumeMl) * 100 : 0;

        if (order.ActualLossPercentage > order.LossThresholdPercentage)
        {
            order.RequiresSupervisorApproval = true;
            order.Status = DecantingStatus.PendingApproval;
        }
        else
        {
            order.Status = DecantingStatus.PendingQc;
        }

        order.ProducedBarcode = $"DEC-BTL-{Guid.NewGuid().ToString()[..8].ToUpper()}";
        await _db.SaveChangesAsync(ct);
        return MapToDto(order);
    }

    public async Task<DecantingDto> CompleteQcAndApproveAsync(Guid orderId, DecantingQcRequest qc, bool isSupervisorApproval = false, CancellationToken ct = default)
    {
        var order = await _db.Set<DecantingOrder>().FirstOrDefaultAsync(o => o.Id == orderId, ct);
        if (order == null) throw new KeyNotFoundException("Decanting order not found");

        if (qc.Passed)
        {
            order.Status = DecantingStatus.Completed;
            order.ApprovedAt = DateTime.UtcNow;
            order.ApprovedByUserId = "SUPERVISOR";
        }
        else
        {
            order.Status = DecantingStatus.PendingApproval;
            order.ApprovalNotes = qc.Notes;
        }

        await _db.SaveChangesAsync(ct);
        return MapToDto(order);
    }

    public async Task<DecantingDto> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        var order = await _db.Set<DecantingOrder>().AsNoTracking().FirstOrDefaultAsync(o => o.Id == id, ct);
        if (order == null) throw new KeyNotFoundException();
        return MapToDto(order);
    }

    public async Task<List<DecantingDto>> ListAsync(Guid warehouseId, CancellationToken ct = default)
    {
        var list = await _db.Set<DecantingOrder>().Where(o => o.WarehouseId == warehouseId).AsNoTracking().ToListAsync(ct);
        return list.Select(MapToDto).ToList();
    }

    private static DecantingDto MapToDto(DecantingOrder o) =>
        new(o.Id, o.OrderNumber, o.SourceItemId, o.TargetDecantSkuId, o.PlannedSourceVolumeMl, o.ActualSourceVolumeUsedMl,
            o.PlannedOutputBottles, o.ActualOutputBottles, o.ActualLossPercentage, o.Status.ToString(), o.RequiresSupervisorApproval, o.ProducedBarcode);
}
