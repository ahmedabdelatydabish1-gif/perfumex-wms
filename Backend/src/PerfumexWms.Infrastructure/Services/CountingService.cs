using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Counting;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Counting;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class CountingService : ICountingService
{
    private readonly AppDbContext _db;
    private readonly IStockPostingService _stockPosting;

    public CountingService(AppDbContext db, IStockPostingService stockPosting)
    {
        _db = db;
        _stockPosting = stockPosting;
    }

    public async Task<CycleCount> CreateCycleCountAsync(CreateCycleCountRequest request, CancellationToken ct = default)
    {
        var count = new CycleCount
        {
            CountNumber = $"CC-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            WarehouseId = request.WarehouseId,
            ScopeType = request.ScopeType,
            IsBlindCount = request.IsBlindCount,
            VarianceThresholdPercent = request.VarianceThresholdPercent,
            Status = CycleCountStatus.InProgress
        };

        var balances = await _db.StockBalances
            .AsNoTracking()
            .Where(b => b.WarehouseId == request.WarehouseId && request.LocationIds.Contains(b.LocationId) && b.Quantity != 0)
            .ToListAsync(ct);
        foreach (var balance in balances)
        {
            count.Lines.Add(new CycleCountLine
            {
                CycleCountId = count.Id,
                LocationId = balance.LocationId,
                ItemId = balance.ItemId,
                BatchId = balance.BatchId,
                SystemQuantity = balance.Quantity,
                Status = CountLineStatus.Pending
            });
        }

        _db.Set<CycleCount>().Add(count);
        await _db.SaveChangesAsync(ct);
        return count;
    }

    public async Task<CycleCountLine> RecordCountAsync(RecordCountRequest request, CancellationToken ct = default)
    {
        var line = await _db.Set<CycleCountLine>()
            .Include(l => l.Recounts)
            .FirstOrDefaultAsync(l => l.Id == request.CycleCountLineId, ct)
            ?? throw new InvalidOperationException("Cycle count line not found.");

        line.CountedQuantity = request.CountedQuantity;
        line.Variance = request.CountedQuantity - line.SystemQuantity;

        var variancePercent = line.SystemQuantity == 0 ? 0 : Math.Abs(line.Variance.Value / line.SystemQuantity) * 100m;
        if (variancePercent > (await _db.Set<CycleCount>().Where(c => c.Lines.Any(l => l.Id == line.Id)).Select(c => c.VarianceThresholdPercent).FirstOrDefaultAsync(ct)))
        {
            line.RecountTriggered = true;
            line.Status = CountLineStatus.RecountRequested;
        }
        else
        {
            line.Status = CountLineStatus.Accepted;
        }

        line.Recounts.Add(new RecountRecord
        {
            CycleCountLineId = line.Id,
            AttemptNumber = line.Recounts.Count + 1,
            CountedQuantity = request.CountedQuantity,
            CounterUserId = request.CounterUserId,
            Reason = line.RecountTriggered ? "Variance exceeded threshold" : "Initial count"
        });

        await _db.SaveChangesAsync(ct);
        return line;
    }

    public async Task<VarianceInvestigation> InvestigateVarianceAsync(VarianceInvestigationRequest request, CancellationToken ct = default)
    {
        var investigation = new VarianceInvestigation
        {
            CycleCountLineId = request.CycleCountLineId,
            DiscrepancyReason = request.DiscrepancyReason,
            RootCause = request.RootCause,
            InvestigatedByUserId = request.InvestigatedByUserId,
            Status = "Resolved"
        };

        _db.Set<VarianceInvestigation>().Add(investigation);
        await _db.SaveChangesAsync(ct);
        return investigation;
    }

    public async Task<PhysicalInventorySession> StartPhysicalInventoryAsync(CreatePhysicalInventoryRequest request, CancellationToken ct = default)
    {
        var session = new PhysicalInventorySession
        {
            SessionNumber = $"PI-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            WarehouseId = request.WarehouseId,
            FreezeMovements = request.FreezeMovements,
            Status = "Active"
        };

        _db.Set<PhysicalInventorySession>().Add(session);
        await _db.SaveChangesAsync(ct);
        return session;
    }

    public async Task<StockAdjustment> CreateStockAdjustmentAsync(CreateStockAdjustmentRequest request, CancellationToken ct = default)
    {
        var adjustment = new StockAdjustment
        {
            AdjustmentNumber = $"ADJ-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            WarehouseId = request.WarehouseId,
            ReasonCode = request.ReasonCode,
            RequestedByUserId = request.RequestedByUserId,
            Status = StockAdjustmentStatus.PendingApproval
        };

        decimal totalValue = 0;
        foreach (var l in request.Lines)
        {
            totalValue += Math.Abs(l.QuantityDelta) * l.UnitCost;
            adjustment.Lines.Add(new StockAdjustmentLine
            {
                StockAdjustmentId = adjustment.Id,
                ItemId = l.ItemId,
                LocationId = l.LocationId,
                BatchId = l.BatchId,
                QuantityDelta = l.QuantityDelta,
                PreviousQuantity = l.PreviousQuantity,
                NewQuantity = l.NewQuantity,
                UnitCost = l.UnitCost
            });
        }
        adjustment.TotalValueDiscrepancy = totalValue;

        _db.Set<StockAdjustment>().Add(adjustment);
        await _db.SaveChangesAsync(ct);
        return adjustment;
    }

    public async Task<StockAdjustment> ApproveStockAdjustmentAsync(Guid adjustmentId, Guid approverUserId, CancellationToken ct = default)
    {
        var adj = await _db.Set<StockAdjustment>().FirstOrDefaultAsync(x => x.Id == adjustmentId, ct)
            ?? throw new InvalidOperationException("Stock adjustment not found.");

        adj.ApprovedByUserId = approverUserId;
        adj.Status = StockAdjustmentStatus.Approved;
        await _db.SaveChangesAsync(ct);
        return adj;
    }

    public async Task<StockAdjustment> PostStockAdjustmentToLedgerAsync(Guid adjustmentId, CancellationToken ct = default)
    {
        var adj = await _db.Set<StockAdjustment>().Include(x => x.Lines).FirstOrDefaultAsync(x => x.Id == adjustmentId, ct)
            ?? throw new InvalidOperationException("Stock adjustment not found.");

        if (adj.Status != StockAdjustmentStatus.Approved)
            throw new InvalidOperationException("Adjustment must be approved before posting to ledger.");

        if (adj.Lines.Count == 0)
            throw new InvalidOperationException("Stock adjustment has no lines.");

        var defaultUomId = await _db.Uoms.Select(u => u.Id).FirstOrDefaultAsync(ct);
        if (defaultUomId == Guid.Empty)
            throw new InvalidOperationException("No unit of measure is configured.");

        var items = adj.Lines.Select(line => line.QuantityDelta < 0
            ? new PostStockItemRequest(line.ItemId, Math.Abs(line.QuantityDelta), defaultUomId,
                BatchId: line.BatchId, FromWarehouseId: adj.WarehouseId, FromLocationId: line.LocationId,
                Reason: adj.ReasonCode)
            : new PostStockItemRequest(line.ItemId, line.QuantityDelta, defaultUomId,
                BatchId: line.BatchId, ToWarehouseId: adj.WarehouseId, ToLocationId: line.LocationId,
                Reason: adj.ReasonCode)).ToList();

        var posting = await _stockPosting.PostTransactionAsync(new PostStockRequest(
            $"{adj.AdjustmentNumber}-POST", "Adjustment", "StockAdjustment", adj.AdjustmentNumber,
            adj.ReasonCode, adj.AdjustmentNumber, "Approved stock adjustment", Items: items), ct);

        adj.Status = StockAdjustmentStatus.Posted;
        await _db.SaveChangesAsync(ct);
        return adj;
    }

    public async Task<List<CycleCount>> GetCycleCountsAsync(Guid warehouseId, CancellationToken ct = default) =>
        await _db.Set<CycleCount>().Include(c => c.Lines).Where(c => c.WarehouseId == warehouseId).ToListAsync(ct);
}
