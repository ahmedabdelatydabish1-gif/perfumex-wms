using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class AllocationService : IAllocationService
{
    private readonly AppDbContext _db;

    public AllocationService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyCollection<AllocationPreviewItemDto>> PreviewAllocationAsync(
        Guid salesOrderId,
        AllocationStrategy? strategy = null,
        CancellationToken ct = default)
    {
        var order = await _db.SalesOrders
            .Include(o => o.Customer)
            .Include(o => o.Lines).ThenInclude(l => l.Item)
            .FirstOrDefaultAsync(o => o.Id == salesOrderId, ct)
            ?? throw new NotFoundException("SalesOrder", salesOrderId);

        var previewItems = new List<AllocationPreviewItemDto>();
        int minShelfLifeDays = Math.Max(order.MinRemainingShelfLifeDays, order.Customer?.MinimumRemainingShelfLifeDays ?? 0);
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var chosenStrategy = strategy ?? AllocationStrategy.FEFO;

        foreach (var line in order.Lines)
        {
            decimal neededQty = line.OrderedQuantity - line.AllocatedQuantity;
            if (neededQty <= 0) continue;

            var eligibleStockQuery = _db.StockBalances
                .Include(sb => sb.Location)
                .Include(sb => sb.Batch)
                .Include(sb => sb.StockStatus)
                .Include(sb => sb.ProductCondition)
                .Where(sb => sb.WarehouseId == order.WarehouseId &&
                             sb.ItemId == line.ItemId &&
                             sb.Quantity - sb.AllocatedQuantity > 0 &&
                             sb.StockStatus.IsAvailable &&
                             sb.StockStatus.Code != StockStatus.Quarantined &&
                             sb.StockStatus.Code != StockStatus.Rejected &&
                             sb.StockStatus.Code != StockStatus.Damaged &&
                             sb.StockStatus.Code != StockStatus.Blocked &&
                             sb.StockStatus.Code != StockStatus.Expired &&
                             (sb.ProductCondition == null || sb.ProductCondition.IsSellable) &&
                             (sb.Batch == null || (sb.Batch.Status != "Recalled" && sb.Batch.Status != "Expired" && sb.Batch.QcStatus != "Quarantined" && sb.Batch.QcStatus != "Failed")));

            if (line.ProductVariantId.HasValue)
            {
                eligibleStockQuery = eligibleStockQuery.Where(sb => sb.ProductVariantId == line.ProductVariantId);
            }

            if (!string.IsNullOrWhiteSpace(line.SpecificBatchNumber))
            {
                eligibleStockQuery = eligibleStockQuery.Where(sb => sb.Batch != null && sb.Batch.Number == line.SpecificBatchNumber.Trim());
            }

            var stockList = await eligibleStockQuery.ToListAsync(ct);

            // tasks20 T126, T127: the planner applies the shelf-life minimum (line, order and customer), FEFO or FIFO, and the
            // order's single-batch requirement; see AllocationPlanner.
            var lineMinDays = Math.Max(minShelfLifeDays, line.MinRemainingShelfLifeDays);
            var candidates = stockList.Select(sb => new AllocationCandidate(
                sb.Id, sb.LocationId, sb.Location.Code, sb.BatchId, sb.Batch?.Number,
                sb.Batch?.ExpiryDate is { } expiry ? DateOnly.FromDateTime(expiry) : null,
                sb.Batch?.ReceivingDate ?? sb.CreatedAt,
                sb.AvailableQuantity));
            var plan = AllocationPlanner.Plan(neededQty, candidates, chosenStrategy,
                string.Equals(order.BatchRequirement, AllocationPlanner.SingleBatchOnly, StringComparison.OrdinalIgnoreCase), lineMinDays, today);

            foreach (var pick in plan.Picks)
            {
                var remainingDays = pick.From.ExpiryDate is { } e ? Math.Max(0, e.DayNumber - today.DayNumber) : 0;
                previewItems.Add(new AllocationPreviewItemDto(
                    line.Id, line.ItemId, line.Item?.Sku ?? "", neededQty, pick.Quantity, pick.From.LocationId, pick.From.LocationCode,
                    pick.From.BatchId, pick.From.BatchNumber, pick.From.ExpiryDate?.ToDateTime(TimeOnly.MinValue), remainingDays,
                    chosenStrategy.ToString(), pick.From.StockBalanceId, plan.ShortReason));
            }
            if (plan.Picks.Count == 0)
            {
                // Nothing eligible: one row with no quantity says why (it is never allocated).
                previewItems.Add(new AllocationPreviewItemDto(line.Id, line.ItemId, line.Item?.Sku ?? "", neededQty, 0, Guid.Empty, "-",
                    null, null, null, 0, chosenStrategy.ToString(), null, plan.ShortReason));
            }
        }

        return previewItems;
    }

    public async Task<IReadOnlyCollection<AllocationDto>> AllocateOrderAsync(
        AllocateSalesOrderRequest request,
        CancellationToken ct = default)
    {
        var order = await _db.SalesOrders
            .Include(o => o.Customer)
            .Include(o => o.Lines).ThenInclude(l => l.Item)
            .FirstOrDefaultAsync(o => o.Id == request.SalesOrderId, ct)
            ?? throw new NotFoundException("SalesOrder", request.SalesOrderId);

        if (order.Status == SalesOrderStatus.Cancelled || order.Status == SalesOrderStatus.Shipped)
        {
            throw new AppException("order_status_invalid", $"Cannot allocate order in status {order.Status}.", 400);
        }

        var previews = await PreviewAllocationAsync(request.SalesOrderId, request.PreferredStrategy, ct);
        if (!request.AllowPartial)
        {
            decimal totalRequired = order.Lines.Sum(l => l.OrderedQuantity - l.AllocatedQuantity);
            decimal totalAllocatable = previews.Sum(p => p.EligibleQuantity);
            if (totalAllocatable < totalRequired)
            {
                throw new AppException("insufficient_stock_full_allocation", "Full allocation requested but insufficient stock is available.", 400);
            }
        }

        var results = new List<AllocationDto>();
        var strategy = request.PreferredStrategy ?? AllocationStrategy.FEFO;

        foreach (var p in previews.Where(p => p.EligibleQuantity > 0))
        {
            var line = order.Lines.First(l => l.Id == p.SalesOrderLineId);
            var allocation = new Allocation(
                order.Id,
                line.Id,
                order.WarehouseId,
                p.LocationId,
                p.ItemId,
                p.EligibleQuantity,
                strategy,
                line.ProductVariantId,
                p.BatchId,
                null,
                null,
                request.Notes);

            _db.Allocations.Add(allocation);

            // Update line
            line.Allocate(p.EligibleQuantity);

            // Update stock balance
            // Exactly the balance row the preview chose (v1 took any row of that location and batch, quarantined ones too).
            var sb = p.StockBalanceId is { } balanceId
                ? await _db.StockBalances.FirstOrDefaultAsync(s => s.Id == balanceId, ct)
                : null;

            if (sb != null)
            {
                sb.Allocate(p.EligibleQuantity);
            }

            results.Add(new AllocationDto(
                allocation.Id,
                order.Id,
                line.Id,
                order.WarehouseId,
                p.LocationId,
                p.LocationCode,
                p.ItemId,
                p.ItemSku,
                line.Item?.NameEn ?? "",
                line.ProductVariantId,
                p.BatchId,
                p.BatchNumber,
                p.ExpiryDate,
                p.EligibleQuantity,
                allocation.Status.ToString(),
                strategy.ToString(),
                null,
                request.Notes));
        }

        // Update overall order status
        if (order.Lines.All(l => l.AllocatedQuantity >= l.OrderedQuantity))
        {
            order.SetStatus(SalesOrderStatus.Allocated);
        }
        else if (order.Lines.Any(l => l.AllocatedQuantity > 0))
        {
            order.SetStatus(SalesOrderStatus.PartiallyAllocated);
        }

        await _db.SaveChangesAsync(ct);
        return results;
    }

    public async Task<AllocationDto> OverrideBatchAsync(
        ManualBatchOverrideRequest request,
        CancellationToken ct = default)
    {
        var allocation = await _db.Allocations
            .Include(a => a.Item)
            .Include(a => a.Location)
            .Include(a => a.Batch)
            .FirstOrDefaultAsync(a => a.Id == request.AllocationId, ct)
            ?? throw new NotFoundException("Allocation", request.AllocationId);

        var newBatch = await _db.Batches.FirstOrDefaultAsync(b => b.Id == request.NewBatchId, ct)
            ?? throw new NotFoundException("Batch", request.NewBatchId);

        if (newBatch.ItemId != allocation.ItemId)
        {
            throw new AppException("batch_item_mismatch", "The selected batch does not belong to the allocated item.", 400);
        }

        if (newBatch.Status == "Expired" || newBatch.IsExpired || newBatch.Status == "Recalled")
        {
            throw new AppException("batch_not_usable", "The selected batch is expired or recalled.", 400);
        }

        // Adjust old stock balance allocation
        var oldSb = await _db.StockBalances
            .FirstOrDefaultAsync(s => s.WarehouseId == allocation.WarehouseId &&
                                      s.LocationId == allocation.LocationId &&
                                      s.ItemId == allocation.ItemId &&
                                      s.BatchId == allocation.BatchId, ct);
        if (oldSb != null)
        {
            oldSb.Deallocate(allocation.AllocatedQuantity);
        }

        // Update new stock balance
        var newSb = await _db.StockBalances
            .FirstOrDefaultAsync(s => s.WarehouseId == allocation.WarehouseId &&
                                      s.ItemId == allocation.ItemId &&
                                      s.BatchId == newBatch.Id &&
                                      s.StockStatus.IsAvailable, ct);

        if (newSb == null || newSb.AvailableQuantity < allocation.AllocatedQuantity)
        {
            throw new AppException("insufficient_stock_new_batch", "Insufficient available stock in selected override batch.", 400);
        }

        newSb.Allocate(allocation.AllocatedQuantity);
        allocation.OverrideBatch(newBatch.Id, request.Reason);

        await _db.SaveChangesAsync(ct);

        return new AllocationDto(
            allocation.Id,
            allocation.SalesOrderId,
            allocation.SalesOrderLineId,
            allocation.WarehouseId,
            allocation.LocationId,
            allocation.Location?.Code ?? "",
            allocation.ItemId,
            allocation.Item?.Sku ?? "",
            allocation.Item?.NameEn ?? "",
            allocation.ProductVariantId,
            newBatch.Id,
            newBatch.Number,
            newBatch.ExpiryDate,
            allocation.AllocatedQuantity,
            allocation.Status.ToString(),
            AllocationStrategy.Manual.ToString(),
            allocation.ReservedUntil,
            allocation.Notes);
    }

    public async Task<IReadOnlyCollection<AllocationDto>> GetAllocationsByOrderAsync(
        Guid salesOrderId,
        CancellationToken ct = default)
    {
        var allocations = await _db.Allocations
            .Include(a => a.Item)
            .Include(a => a.Location)
            .Include(a => a.Batch)
            .Where(a => a.SalesOrderId == salesOrderId)
            .ToListAsync(ct);

        return allocations.Select(a => new AllocationDto(
            a.Id,
            a.SalesOrderId,
            a.SalesOrderLineId,
            a.WarehouseId,
            a.LocationId,
            a.Location?.Code ?? "",
            a.ItemId,
            a.Item?.Sku ?? "",
            a.Item?.NameEn ?? "",
            a.ProductVariantId,
            a.BatchId,
            a.Batch?.Number,
            a.Batch?.ExpiryDate,
            a.AllocatedQuantity,
            a.Status.ToString(),
            a.StrategyUsed.ToString(),
            a.ReservedUntil,
            a.Notes)).ToList();
    }

    public async Task DeallocateOrderAsync(Guid salesOrderId, string reason, CancellationToken ct = default)
    {
        var allocations = await _db.Allocations
            .Where(a => a.SalesOrderId == salesOrderId && a.Status == AllocationStatus.Allocated)
            .ToListAsync(ct);

        foreach (var a in allocations)
        {
            var sb = await _db.StockBalances
                .FirstOrDefaultAsync(s => s.WarehouseId == a.WarehouseId &&
                                          s.LocationId == a.LocationId &&
                                          s.ItemId == a.ItemId &&
                                          s.BatchId == a.BatchId, ct);
            if (sb != null)
            {
                sb.Deallocate(a.AllocatedQuantity);
            }
            a.Cancel(reason);
        }

        var order = await _db.SalesOrders
            .Include(o => o.Lines)
            .FirstOrDefaultAsync(o => o.Id == salesOrderId, ct);

        if (order != null)
        {
            foreach (var line in order.Lines)
            {
                line.Deallocate(line.AllocatedQuantity);
            }
            order.SetStatus(SalesOrderStatus.Confirmed);
        }

        await _db.SaveChangesAsync(ct);
    }

    public async Task<ReservationDto> ReserveStockAsync(
        CreateReservationRequest request,
        CancellationToken ct = default)
    {
        var order = await _db.SalesOrders.FirstOrDefaultAsync(o => o.Id == request.SalesOrderId, ct)
            ?? throw new NotFoundException("SalesOrder", request.SalesOrderId);

        var expiry = request.ReservedUntil ?? DateTimeOffset.UtcNow.AddHours(24);

        var reservation = new Reservation(
            request.SalesOrderId,
            request.WarehouseId,
            request.ItemId,
            request.Quantity,
            expiry,
            request.SalesOrderLineId,
            request.BatchId,
            request.Priority,
            request.Notes);

        _db.Reservations.Add(reservation);
        await _db.SaveChangesAsync(ct);

        return new ReservationDto(
            reservation.Id,
            reservation.SalesOrderId,
            reservation.WarehouseId,
            reservation.ItemId,
            reservation.Quantity,
            reservation.ReservedUntil,
            reservation.Priority,
            reservation.Status.ToString(),
            reservation.CancellationReason,
            reservation.Notes);
    }

    public async Task<ReservationDto> CancelReservationAsync(
        Guid reservationId,
        CancelReservationRequest request,
        CancellationToken ct = default)
    {
        var reservation = await _db.Reservations.FirstOrDefaultAsync(r => r.Id == reservationId, ct)
            ?? throw new NotFoundException("Reservation", reservationId);

        var policy = await _db.ReservationPolicies
            .FirstOrDefaultAsync(p => p.WarehouseId == reservation.WarehouseId && p.IsActive, ct);

        if (policy?.RequireApprovalForCancellation == true && string.IsNullOrWhiteSpace(request.ApprovedBy))
        {
            throw new AppException("approval_required_for_cancellation", "Cancellation requires managerial approval per reservation policy.", 403);
        }

        reservation.Cancel(request.Reason);
        await _db.SaveChangesAsync(ct);

        return new ReservationDto(
            reservation.Id,
            reservation.SalesOrderId,
            reservation.WarehouseId,
            reservation.ItemId,
            reservation.Quantity,
            reservation.ReservedUntil,
            reservation.Priority,
            reservation.Status.ToString(),
            reservation.CancellationReason,
            reservation.Notes);
    }

    public async Task<int> ExpireReservationsJobAsync(CancellationToken ct = default)
    {
        var now = DateTimeOffset.UtcNow;
        var expired = await _db.Reservations
            .Where(r => r.Status == ReservationStatus.Active && r.ReservedUntil <= now)
            .ToListAsync(ct);

        foreach (var r in expired)
        {
            r.Expire();
        }

        await _db.SaveChangesAsync(ct);
        return expired.Count;
    }
}
