using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class WavePickingService : IWavePickingService
{
    private readonly AppDbContext _db;
    private readonly IStockPostingService _stockPostingService;

    public WavePickingService(AppDbContext db, IStockPostingService stockPostingService)
    {
        _db = db;
        _stockPostingService = stockPostingService;
    }

    public async Task<WaveDto> CreateWaveAsync(CreateWaveRequest request, CancellationToken ct = default)
    {
        if (request.SalesOrderIds.Count == 0)
        {
            throw new AppException("wave_orders_empty", "At least one sales order is required to form a wave.", 400);
        }

        var orders = await _db.SalesOrders
            .Include(o => o.Lines)
            .Where(o => request.SalesOrderIds.Contains(o.Id))
            .ToListAsync(ct);

        if (orders.Count != request.SalesOrderIds.Count)
        {
            throw new AppException("some_orders_not_found", "One or more sales orders were not found.", 404);
        }

        foreach (var ord in orders)
        {
            if (ord.WarehouseId != request.WarehouseId)
            {
                throw new AppException("wave_warehouse_mismatch", $"Sales Order {ord.OrderNumber} does not belong to the requested warehouse.", 400);
            }
            if (ord.Status != SalesOrderStatus.Allocated && ord.Status != SalesOrderStatus.PartiallyAllocated)
            {
                throw new AppException("order_not_allocated", $"Sales Order {ord.OrderNumber} must be allocated before wave planning.", 400);
            }
        }

        string waveNum = $"WV-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
        var wave = new Wave(
            waveNum,
            request.WarehouseId,
            request.PickingMethod,
            request.Priority,
            request.AssignedTeam,
            request.Notes);

        int seq = 1;
        decimal totalQty = 0;
        int totalLines = 0;

        foreach (var ord in orders)
        {
            wave.AddOrder(ord.Id, seq++);
            totalQty += ord.AllocatedQuantity;
            totalLines += ord.Lines.Count(l => l.AllocatedQuantity > 0);
        }

        wave.SetTotals(totalQty, totalLines);
        _db.Waves.Add(wave);
        await _db.SaveChangesAsync(ct);

        return MapWaveToDto(wave, orders);
    }

    public async Task<WaveDto> ReleaseWaveAsync(Guid waveId, CancellationToken ct = default)
    {
        var wave = await _db.Waves
            .Include(w => w.Orders)
            .FirstOrDefaultAsync(w => w.Id == waveId, ct)
            ?? throw new NotFoundException("Wave", waveId);

        wave.Release();
        await GeneratePickingTasksForWaveAsync(waveId, ct);

        // Update sales orders to InPicking
        var orderIds = wave.Orders.Select(o => o.SalesOrderId).ToList();
        var orders = await _db.SalesOrders.Where(o => orderIds.Contains(o.Id)).ToListAsync(ct);
        foreach (var o in orders)
        {
            o.SetStatus(SalesOrderStatus.InPicking);
        }

        await _db.SaveChangesAsync(ct);
        return MapWaveToDto(wave, orders);
    }

    public async Task<WaveDto> GetWaveByIdAsync(Guid waveId, CancellationToken ct = default)
    {
        var wave = await _db.Waves
            .Include(w => w.Orders)
            .FirstOrDefaultAsync(w => w.Id == waveId, ct)
            ?? throw new NotFoundException("Wave", waveId);

        var orderIds = wave.Orders.Select(o => o.SalesOrderId).ToList();
        var orders = await _db.SalesOrders.Where(o => orderIds.Contains(o.Id)).ToListAsync(ct);

        return MapWaveToDto(wave, orders);
    }

    public async Task<IReadOnlyCollection<WaveDto>> GetWavesAsync(
        Guid warehouseId,
        WaveStatus? status = null,
        CancellationToken ct = default)
    {
        var query = _db.Waves.Include(w => w.Orders).Where(w => w.WarehouseId == warehouseId);
        if (status.HasValue)
        {
            query = query.Where(w => w.Status == status.Value);
        }

        var waves = await query.OrderByDescending(w => w.Priority).ThenByDescending(w => w.CreatedAt).ToListAsync(ct);
        var allOrderIds = waves.SelectMany(w => w.Orders.Select(o => o.SalesOrderId)).Distinct().ToList();
        var orders = await _db.SalesOrders.Where(o => allOrderIds.Contains(o.Id)).ToListAsync(ct);

        return waves.Select(w => MapWaveToDto(w, orders)).ToList();
    }

    public async Task<IReadOnlyCollection<PickingTaskDto>> GeneratePickingTasksForWaveAsync(
        Guid waveId,
        CancellationToken ct = default)
    {
        var wave = await _db.Waves
            .Include(w => w.Orders)
            .FirstOrDefaultAsync(w => w.Id == waveId, ct)
            ?? throw new NotFoundException("Wave", waveId);

        var orderIds = wave.Orders.Select(o => o.SalesOrderId).ToList();
        var allocations = await _db.Allocations
            .Include(a => a.Location).ThenInclude(l => l.Aisle)
            .Include(a => a.Location).ThenInclude(l => l.Rack)
            .Include(a => a.Location).ThenInclude(l => l.Bin)
            .Include(a => a.Item)
            .Include(a => a.Batch)
            .Where(a => orderIds.Contains(a.SalesOrderId) && a.Status == AllocationStatus.Allocated)
            .ToListAsync(ct);

        // Pick Path Rule
        var pathRule = await _db.PickPathRules
            .FirstOrDefaultAsync(r => r.WarehouseId == wave.WarehouseId && r.IsActive, ct);

        // Optimize pick path sorting (Zone -> Aisle -> Rack -> Bin)
        var sortedAllocations = allocations.OrderBy(a => a.Location?.ZoneId.ToString() ?? "")
            .ThenBy(a => a.Location?.Aisle?.Code ?? "")
            .ThenBy(a => a.Location?.Rack?.Code ?? "")
            .ThenBy(a => a.Location?.Bin?.Code ?? "")
            .ThenBy(a => a.Location?.Code ?? "")
            .ToList();

        // Staging location
        var stagingLoc = await _db.Locations
            .FirstOrDefaultAsync(l => l.WarehouseId == wave.WarehouseId && l.StorageType == "Staging" && l.Status != "Blocked", ct);

        var tasks = new List<PickingTask>();

        if (wave.PickingMethod == PickingMethod.SingleOrder)
        {
            foreach (var orderId in orderIds)
            {
                string taskNum = $"PK-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
                var task = new PickingTask(taskNum, wave.WarehouseId, wave.PickingMethod, wave.Id, orderId, stagingLocationId: stagingLoc?.Id);
                int seq = 1;
                foreach (var alloc in sortedAllocations.Where(a => a.SalesOrderId == orderId))
                {
                    task.AddLine(alloc.SalesOrderLineId, alloc.ItemId, alloc.LocationId, alloc.AllocatedQuantity, seq++, alloc.Id, alloc.ProductVariantId, alloc.BatchId);
                }
                tasks.Add(task);
            }
        }
        else if (wave.PickingMethod == PickingMethod.Zone)
        {
            var zoneGroups = sortedAllocations.GroupBy(a => a.Location?.ZoneId?.ToString() ?? "Default");
            foreach (var grp in zoneGroups)
            {
                string taskNum = $"PK-ZN-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
                var task = new PickingTask(taskNum, wave.WarehouseId, wave.PickingMethod, wave.Id, stagingLocationId: stagingLoc?.Id, zone: grp.Key);
                int seq = 1;
                foreach (var alloc in grp)
                {
                    task.AddLine(alloc.SalesOrderLineId, alloc.ItemId, alloc.LocationId, alloc.AllocatedQuantity, seq++, alloc.Id, alloc.ProductVariantId, alloc.BatchId);
                }
                tasks.Add(task);
            }
        }
        else if (wave.PickingMethod == PickingMethod.Cluster)
        {
            // Cluster picking: assign a tote per order
            string taskNum = $"PK-CL-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
            var task = new PickingTask(taskNum, wave.WarehouseId, wave.PickingMethod, wave.Id, stagingLocationId: stagingLoc?.Id);
            int seq = 1;
            foreach (var alloc in sortedAllocations)
            {
                string toteBarcode = $"TOTE-{alloc.SalesOrderId.ToString()[..6].ToUpperInvariant()}";
                task.AddLine(alloc.SalesOrderLineId, alloc.ItemId, alloc.LocationId, alloc.AllocatedQuantity, seq++, alloc.Id, alloc.ProductVariantId, alloc.BatchId, toteBarcode);
            }
            tasks.Add(task);
        }
        else // Batch
        {
            string taskNum = $"PK-BT-{DateTime.UtcNow:yyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpperInvariant()}";
            var task = new PickingTask(taskNum, wave.WarehouseId, wave.PickingMethod, wave.Id, stagingLocationId: stagingLoc?.Id);
            int seq = 1;
            foreach (var alloc in sortedAllocations)
            {
                task.AddLine(alloc.SalesOrderLineId, alloc.ItemId, alloc.LocationId, alloc.AllocatedQuantity, seq++, alloc.Id, alloc.ProductVariantId, alloc.BatchId);
            }
            tasks.Add(task);
        }

        _db.PickingTasks.AddRange(tasks);
        await _db.SaveChangesAsync(ct);

        return tasks.Select(MapTaskToDto).ToList();
    }

    public async Task<PickingTaskDto> GetPickingTaskByIdAsync(Guid taskId, CancellationToken ct = default)
    {
        var task = await _db.PickingTasks
            .Include(t => t.Lines).ThenInclude(l => l.Item)
            .Include(t => t.Lines).ThenInclude(l => l.FromLocation)
            .Include(t => t.Lines).ThenInclude(l => l.Batch)
            .FirstOrDefaultAsync(t => t.Id == taskId, ct)
            ?? throw new NotFoundException("PickingTask", taskId);

        return MapTaskToDto(task);
    }

    public async Task<IReadOnlyCollection<PickingTaskDto>> GetPickingTasksAsync(
        Guid warehouseId,
        Guid? assignedUserId = null,
        PickingTaskStatus? status = null,
        CancellationToken ct = default)
    {
        var query = _db.PickingTasks
            .Include(t => t.Lines).ThenInclude(l => l.Item)
            .Include(t => t.Lines).ThenInclude(l => l.FromLocation)
            .Include(t => t.Lines).ThenInclude(l => l.Batch)
            .Where(t => t.WarehouseId == warehouseId);

        if (assignedUserId.HasValue) query = query.Where(t => t.AssignedUserId == assignedUserId.Value);
        if (status.HasValue) query = query.Where(t => t.Status == status.Value);

        var list = await query.OrderByDescending(t => t.CreatedAt).ToListAsync(ct);
        return list.Select(MapTaskToDto).ToList();
    }

    public async Task<PickingLineDto> RecordScanPickAsync(
        ScanPickRequest request,
        CancellationToken ct = default)
    {
        var task = await _db.PickingTasks
            .Include(t => t.Lines).ThenInclude(l => l.FromLocation)
            .Include(t => t.Lines).ThenInclude(l => l.Item)
            .Include(t => t.Lines).ThenInclude(l => l.Batch)
            .FirstOrDefaultAsync(t => t.Id == request.PickingTaskId, ct)
            ?? throw new NotFoundException("PickingTask", request.PickingTaskId);

        var line = task.Lines.FirstOrDefault(l => l.Id == request.PickingLineId)
            ?? throw new NotFoundException("PickingLine", request.PickingLineId);

        // Location verification
        if (line.FromLocation?.Barcode != request.ScannedLocationBarcode.Trim() &&
            line.FromLocation?.Code != request.ScannedLocationBarcode.Trim())
        {
            throw new AppException("location_mismatch", $"Scanned location {request.ScannedLocationBarcode} does not match required location {line.FromLocation?.Code}.", 400);
        }

        // Item / Barcode verification
        if (line.Item?.Sku != request.ScannedItemBarcode.Trim() &&
            line.Item?.Barcode != request.ScannedItemBarcode.Trim())
        {
            throw new AppException("item_mismatch", $"Scanned item {request.ScannedItemBarcode} does not match required item {line.Item?.Sku}.", 400);
        }

        if (task.Status == PickingTaskStatus.Pending)
        {
            task.Start();
        }

        line.RecordPick(request.Quantity);

        // Update sales order line picked quantity
        var soLine = await _db.SalesOrderLines.FirstOrDefaultAsync(s => s.Id == line.SalesOrderLineId, ct);
        if (soLine != null)
        {
            soLine.Pick(request.Quantity);
        }

        // Validate product condition & staging rules
        if (line.Item != null && line.Batch != null && line.Batch.QcStatus is "Quarantined" or "Rejected")
        {
            throw new AppException("stock_quarantined_for_pick", $"Batch '{line.Batch.Number}' is currently {line.Batch.QcStatus} and cannot be picked.", 400);
        }

        // Move stock to staging location if configured
        if (task.StagingLocationId.HasValue && line.Item != null)
        {
            var stagingLoc = await _db.Locations.FirstOrDefaultAsync(l => l.Id == task.StagingLocationId.Value, ct);
            if (stagingLoc != null && line.Item.TemperatureMin.HasValue && stagingLoc.MaxTemperature.HasValue && line.Item.TemperatureMin.Value > stagingLoc.MaxTemperature.Value)
            {
                throw new AppException("staging_temp_incompatible", $"Staging location '{stagingLoc.Code}' temperature is below item required minimum.", 400);
            }
            // A failed move must fail the pick: otherwise dispatch would later look for the stock in staging and not find it
            await _stockPostingService.PostTransactionAsync(new PostStockRequest(
                TransactionNumber: $"PICK-MV-{Guid.NewGuid().ToString()[..8].ToUpperInvariant()}",
                TransactionType: "Relocation",
                DocumentType: "PickingTask",
                DocumentRef: task.TaskNumber,
                Reason: "Picked to staging",
                Items: [
                    new PostStockItemRequest(
                        ItemId: line.ItemId,
                        Quantity: request.Quantity,
                        UomId: line.Item.BaseUomId,
                        FromWarehouseId: task.WarehouseId,
                        ToWarehouseId: task.WarehouseId,
                        FromLocationId: line.FromLocationId,
                        ToLocationId: task.StagingLocationId.Value,
                        BatchId: line.BatchId)
                ]), ct);
        }

        // Check if task is completed
        if (task.Lines.All(l => l.Status == "Picked" || l.Status == "ShortPicked" || l.Status == "Skipped"))
        {
            task.Complete();
        }

        await _db.SaveChangesAsync(ct);

        return MapLineToDto(line);
    }

    public async Task<ShortPickResultDto> RecordShortPickAsync(
        ShortPickRequest request,
        CancellationToken ct = default)
    {
        var task = await _db.PickingTasks
            .Include(t => t.Lines).ThenInclude(l => l.Item)
            .Include(t => t.Lines).ThenInclude(l => l.FromLocation)
            .FirstOrDefaultAsync(t => t.Id == request.PickingTaskId, ct)
            ?? throw new NotFoundException("PickingTask", request.PickingTaskId);

        var line = task.Lines.FirstOrDefault(l => l.Id == request.PickingLineId)
            ?? throw new NotFoundException("PickingLine", request.PickingLineId);

        line.RecordPick(request.PickedQuantity);

        decimal shortQty = line.RequestedQuantity - request.PickedQuantity;

        // Search alternate stock in other locations
        var alternateStock = await _db.StockBalances
            .Include(sb => sb.Location)
            .Where(sb => sb.WarehouseId == task.WarehouseId &&
                         sb.LocationId != line.FromLocationId &&
                         sb.ItemId == line.ItemId &&
                         sb.AvailableQuantity >= shortQty &&
                         sb.StockStatus.IsAvailable)
            .FirstOrDefaultAsync(ct);

        bool alternateFound = alternateStock != null;
        string actionTaken = alternateFound ? "AlternateStockLocated" : "Backordered";

        var shortRecord = new ShortPickRecord(
            line.Id,
            line.ItemId,
            line.RequestedQuantity,
            request.PickedQuantity,
            request.Reason,
            alternateFound,
            actionTaken,
            request.Notes);

        _db.ShortPickRecords.Add(shortRecord);

        // Update sales order line
        var soLine = await _db.SalesOrderLines.FirstOrDefaultAsync(s => s.Id == line.SalesOrderLineId, ct);
        if (soLine != null)
        {
            soLine.Pick(request.PickedQuantity);
        }

        await _db.SaveChangesAsync(ct);

        return new ShortPickResultDto(
            shortRecord.Id,
            line.Id,
            line.RequestedQuantity,
            request.PickedQuantity,
            shortQty,
            request.Reason,
            alternateFound,
            alternateStock?.LocationId,
            actionTaken);
    }

    public async Task<PickingTaskDto> CompletePickingTaskAsync(Guid taskId, CancellationToken ct = default)
    {
        var task = await _db.PickingTasks
            .Include(t => t.Lines).ThenInclude(l => l.Item)
            .Include(t => t.Lines).ThenInclude(l => l.FromLocation)
            .Include(t => t.Lines).ThenInclude(l => l.Batch)
            .FirstOrDefaultAsync(t => t.Id == taskId, ct)
            ?? throw new NotFoundException("PickingTask", taskId);

        task.Complete();
        await _db.SaveChangesAsync(ct);

        return MapTaskToDto(task);
    }

    private static WaveDto MapWaveToDto(Wave wave, IReadOnlyCollection<SalesOrder> orders)
    {
        var orderDict = orders.ToDictionary(o => o.Id, o => o.OrderNumber);
        return new WaveDto(
            wave.Id,
            wave.WaveNumber,
            wave.WarehouseId,
            wave.PickingMethod.ToString(),
            wave.Status.ToString(),
            wave.Priority,
            wave.AssignedTeam,
            wave.TotalQuantity,
            wave.TotalOrders,
            wave.TotalLines,
            wave.ReleasedAt,
            wave.CompletedAt,
            wave.Notes,
            wave.Orders.Select(o => new WaveOrderDto(
                o.Id,
                o.SalesOrderId,
                orderDict.GetValueOrDefault(o.SalesOrderId, ""),
                o.SequenceOrder,
                o.Status)).ToList());
    }

    private static PickingTaskDto MapTaskToDto(PickingTask t) =>
        new PickingTaskDto(
            t.Id,
            t.TaskNumber,
            t.WarehouseId,
            t.PickingMethod.ToString(),
            t.WaveId,
            t.SalesOrderId,
            t.AssignedUserId,
            t.StagingLocationId,
            t.Zone,
            t.Status.ToString(),
            t.TotalRequestedQuantity,
            t.TotalPickedQuantity,
            t.StartedAt,
            t.CompletedAt,
            t.Lines.Select(MapLineToDto).ToList());

    private static PickingLineDto MapLineToDto(PickingLine l) =>
        new PickingLineDto(
            l.Id,
            l.PickingTaskId,
            l.SalesOrderLineId,
            l.ItemId,
            l.Item?.Sku ?? "",
            l.Item?.NameEn ?? "",
            l.FromLocationId,
            l.FromLocation?.Code ?? "",
            l.FromLocation?.Barcode ?? "",
            l.BatchId,
            l.Batch?.Number,
            l.RequestedQuantity,
            l.PickedQuantity,
            l.SequenceNumber,
            l.ToteBarcode,
            l.Status);
}
