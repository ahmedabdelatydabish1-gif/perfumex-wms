using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Counting;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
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

        var count = await _db.Set<CycleCount>().FirstAsync(c => c.Id == line.CycleCountId, ct);
        if (count.Status is not (CycleCountStatus.InProgress or CycleCountStatus.Scheduled))
            throw new AppException("count_closed", MessageKeys.CountClosed, 409);
        if (request.CountedQuantity < 0)
            throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("countedQuantity", "invalid", MessageKeys.InvalidValue)]);
        var variancePercent = line.SystemQuantity == 0 ? (line.Variance.Value == 0 ? 0 : 100m) : Math.Abs(line.Variance.Value / line.SystemQuantity) * 100m;
        // Over the threshold the first count asks for a recount; the recount is final (tasks20 T131).
        if (variancePercent > count.VarianceThresholdPercent && line.Recounts.Count == 0)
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

        if (adj.Status != StockAdjustmentStatus.PendingApproval)
            throw new AppException("adjustment_state", MessageKeys.AdjustmentState, 409);
        // Four eyes: the person who asked for the adjustment cannot approve it (tasks20 T131).
        if (adj.RequestedByUserId == approverUserId)
            throw new AppException("self_approval", MessageKeys.SelfApproval, 403);
        adj.ApprovedByUserId = approverUserId;
        adj.Status = StockAdjustmentStatus.Approved;
        adj.DecidedAt = DateTime.UtcNow;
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

        // Each line in its item's own base unit (v1 used the first unit in the table) and the available status.
        var itemIds = adj.Lines.Select(l => l.ItemId).Distinct().ToList();
        var uoms = await _db.Items.AsNoTracking().Where(i => itemIds.Contains(i.Id)).ToDictionaryAsync(i => i.Id, i => i.BaseUomId, ct);
        var available = await _db.StockStatuses.AsNoTracking().Where(x => x.Code == StockStatus.Available).Select(x => (Guid?)x.Id).FirstOrDefaultAsync(ct);
        var items = adj.Lines.Where(l => l.QuantityDelta != 0).Select(line => line.QuantityDelta < 0
            ? new PostStockItemRequest(line.ItemId, Math.Abs(line.QuantityDelta), uoms[line.ItemId],
                BatchId: line.BatchId, FromWarehouseId: adj.WarehouseId, FromLocationId: line.LocationId, FromStockStatusId: available,
                Reason: adj.ReasonCode, TransactionType: "Adjustment")
            : new PostStockItemRequest(line.ItemId, line.QuantityDelta, uoms[line.ItemId],
                BatchId: line.BatchId, ToWarehouseId: adj.WarehouseId, ToLocationId: line.LocationId, ToStockStatusId: available,
                Reason: adj.ReasonCode, TransactionType: "Adjustment")).ToList();

        var posting = await _stockPosting.PostTransactionAsync(new PostStockRequest(
            $"{adj.AdjustmentNumber}-POST", "Adjustment", "StockAdjustment", adj.AdjustmentNumber,
            adj.ReasonCode, adj.AdjustmentNumber, "Approved stock adjustment", Items: items), ct);

        adj.Status = StockAdjustmentStatus.Posted;
        if (adj.CycleCountId is { } countId && await _db.Set<CycleCount>().FirstOrDefaultAsync(c => c.Id == countId, ct) is { } count)
        {
            count.Status = CycleCountStatus.Completed;
            count.CompletedAt = DateTime.UtcNow;
        }
        await _db.SaveChangesAsync(ct);
        return adj;
    }

    public async Task<CountSheetDto> GetSheetAsync(Guid cycleCountId, bool mayReview, CancellationToken ct = default)
    {
        var count = await _db.Set<CycleCount>().AsNoTracking().Include(c => c.Lines).ThenInclude(l => l.Recounts).FirstOrDefaultAsync(c => c.Id == cycleCountId, ct)
            ?? throw new NotFoundException("CycleCount", cycleCountId);
        var locationIds = count.Lines.Select(l => l.LocationId).Distinct().ToList();
        var itemIds = count.Lines.Select(l => l.ItemId).Distinct().ToList();
        var batchIds = count.Lines.Where(l => l.BatchId != null).Select(l => l.BatchId!.Value).Distinct().ToList();
        var locations = await _db.Locations.AsNoTracking().Where(l => locationIds.Contains(l.Id)).ToDictionaryAsync(l => l.Id, l => l.Code, ct);
        var items = await _db.Items.AsNoTracking().Where(i => itemIds.Contains(i.Id)).ToDictionaryAsync(i => i.Id, i => new { i.Sku, i.NameEn }, ct);
        var batches = await _db.Batches.AsNoTracking().Where(b => batchIds.Contains(b.Id)).ToDictionaryAsync(b => b.Id, b => b.Number, ct);
        // Blind: the counter never sees the expected quantity. A reviewer sees it once counting is submitted.
        var show = !count.IsBlindCount || (mayReview && count.Status is not (CycleCountStatus.InProgress or CycleCountStatus.Scheduled));
        return new CountSheetDto(count.Id, count.CountNumber, count.IsBlindCount, count.Status.ToString(), count.VarianceThresholdPercent, count.StockAdjustmentId,
            count.Lines.OrderBy(l => locations.GetValueOrDefault(l.LocationId)).Select(l => new CountSheetLineDto(
                l.Id, locations.GetValueOrDefault(l.LocationId) ?? "", items.GetValueOrDefault(l.ItemId)?.Sku ?? "", items.GetValueOrDefault(l.ItemId)?.NameEn ?? "",
                l.BatchId is { } b ? batches.GetValueOrDefault(b) : null,
                show ? l.SystemQuantity : null, l.CountedQuantity, show ? l.Variance : null, l.Status.ToString(), l.Recounts.Count)).ToList());
    }

    public async Task<CountSheetDto> SubmitAsync(Guid cycleCountId, Guid requestedByUserId, CancellationToken ct = default)
    {
        var count = await _db.Set<CycleCount>().Include(c => c.Lines).FirstOrDefaultAsync(c => c.Id == cycleCountId, ct)
            ?? throw new NotFoundException("CycleCount", cycleCountId);
        if (count.Status is not (CycleCountStatus.InProgress or CycleCountStatus.Scheduled))
            throw new AppException("count_closed", MessageKeys.CountClosed, 409);
        var open = count.Lines.Where(l => l.Status is CountLineStatus.Pending or CountLineStatus.RecountRequested).ToList();
        if (open.Count > 0)
            throw new AppException("count_incomplete", MessageKeys.CountIncomplete, 409,
                open.Select(l => new FieldError($"lines[{l.Id}]", l.Status == CountLineStatus.Pending ? "not_counted" : "recount", MessageKeys.CountIncomplete)).ToList());

        var differences = count.Lines.Where(l => l.Variance is { } v && v != 0).ToList();
        if (differences.Count == 0)
        {
            count.Status = CycleCountStatus.Completed;
            count.CompletedAt = DateTime.UtcNow;
        }
        else
        {
            // One adjustment for all differences; it changes nothing until another person approves it and it is posted.
            var adjustment = new StockAdjustment
            {
                AdjustmentNumber = $"ADJ-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
                WarehouseId = count.WarehouseId,
                ReasonCode = "CycleCountVariance",
                RequestedByUserId = requestedByUserId,
                Status = StockAdjustmentStatus.PendingApproval,
                CycleCountId = count.Id,
            };
            foreach (var l in differences)
            {
                adjustment.Lines.Add(new StockAdjustmentLine
                {
                    StockAdjustmentId = adjustment.Id, ItemId = l.ItemId, LocationId = l.LocationId, BatchId = l.BatchId,
                    QuantityDelta = l.Variance!.Value, PreviousQuantity = l.SystemQuantity, NewQuantity = l.CountedQuantity!.Value,
                });
            }
            _db.Set<StockAdjustment>().Add(adjustment);
            count.StockAdjustmentId = adjustment.Id;
            count.Status = CycleCountStatus.ReviewPending;
        }
        await _db.SaveChangesAsync(ct);
        return await GetSheetAsync(count.Id, mayReview: true, ct);
    }

    public async Task<StockAdjustment> RejectStockAdjustmentAsync(Guid adjustmentId, Guid userId, string reason, CancellationToken ct = default)
    {
        var adj = await _db.Set<StockAdjustment>().Include(x => x.Lines).FirstOrDefaultAsync(x => x.Id == adjustmentId, ct)
            ?? throw new NotFoundException("StockAdjustment", adjustmentId);
        if (adj.Status != StockAdjustmentStatus.PendingApproval)
            throw new AppException("adjustment_state", MessageKeys.AdjustmentState, 409);
        if (string.IsNullOrWhiteSpace(reason) || reason.Trim().Length < 5)
            throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("reason", "required", MessageKeys.Required)]);
        adj.Status = StockAdjustmentStatus.Rejected;
        adj.ApprovedByUserId = userId;
        adj.RejectionReason = reason.Trim();
        adj.DecidedAt = DateTime.UtcNow;
        // The count reopens: the lines with differences are counted again.
        if (adj.CycleCountId is { } countId && await _db.Set<CycleCount>().Include(c => c.Lines).FirstOrDefaultAsync(c => c.Id == countId, ct) is { } count)
        {
            count.Status = CycleCountStatus.InProgress;
            count.StockAdjustmentId = null;
            foreach (var line in count.Lines.Where(l => l.Variance is { } v && v != 0))
            {
                line.Status = CountLineStatus.RecountRequested;
                line.RecountTriggered = true;
            }
        }
        await _db.SaveChangesAsync(ct);
        return adj;
    }

    public async Task<List<CycleCount>> GetCycleCountsAsync(Guid warehouseId, CancellationToken ct = default) =>
        await _db.Set<CycleCount>().Include(c => c.Lines).Where(c => c.WarehouseId == warehouseId).ToListAsync(ct);
}
