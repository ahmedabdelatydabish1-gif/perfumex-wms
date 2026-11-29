using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Notifications;
using PerfumexWms.Application.Returns;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Notifications;
using PerfumexWms.Domain.Returns;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// Batch recall on real data (tasks20 T130, F29). v1 wrote a recall with a fixed 1,200 units, "blocked" by setting a flag and
/// "notified" by changing the status. Now:
/// <list type="number">
/// <item>Initiate (a person): the affected batches are the batch and the finished batches made from it (genealogy); the
/// affected stock is every balance of them; the customers are the orders holding them.</item>
/// <item>Quarantine: every unit is moved to Quarantined through the stock ledger (status change) and the batches are marked
/// Recalled, so allocation skips them.</item>
/// <item>Notify: an in-app notification to everyone who may see recalls; the customer messages are Simulated (no email or EDI
/// is sent) and labelled so.</item>
/// <item>Close (a person, with notes). The report keeps who did each step and when.</item>
/// </list>
/// </summary>
public class RecallService(
    AppDbContext db,
    IBatchGenealogyService genealogy,
    IStockPostingService posting,
    INotificationService notifications,
    ICurrentUser user) : IRecallService
{
    public async Task<RecallStatusDto> InitiateRecallAsync(InitiateRecallRequest req, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(req.Reason))
            throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("reason", "required", MessageKeys.Required)]);
        var number = req.BatchNumber?.Trim().ToUpperInvariant() ?? string.Empty;
        var batch = req.BatchId is { } id
            ? await db.Batches.AsNoTracking().FirstOrDefaultAsync(b => b.Id == id, ct)
            : await db.Batches.AsNoTracking().FirstOrDefaultAsync(b => b.ItemId == req.TargetItemId && b.Number == number, ct);
        if (batch is null)
            throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("batchId", "not_found", MessageKeys.LookupNotFound)]);
        if (await db.BatchRecalls.AnyAsync(r => r.TargetBatchId == batch.Id && r.Status != "Closed", ct))
            throw new AppException("recall_open", MessageKeys.RecallOpen, 409);

        var tree = await genealogy.GetAsync(batch.Id, ct);
        var batchIds = tree.FinishedBatches.Select(f => f.Batch.Id).Append(batch.Id).Distinct().ToList();
        var balances = await db.StockBalances.AsNoTracking()
            .Include(s => s.StockStatus).Include(s => s.Batch).Include(s => s.Warehouse)
            .Where(s => s.BatchId != null && batchIds.Contains(s.BatchId.Value) && s.Quantity > 0)
            .ToListAsync(ct);
        var companyId = balances.Select(b => b.Warehouse?.CompanyId).FirstOrDefault(c => c is not null)
            ?? user.CompanyIds.FirstOrDefault();

        var recall = new BatchRecall
        {
            CompanyId = companyId,
            RecallCode = $"RCL-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            TargetItemId = batch.ItemId,
            TargetBatchId = batch.Id,
            TargetBatchNumber = batch.Number,
            Reason = req.Reason.Trim(),
            SeverityLevel = string.IsNullOrWhiteSpace(req.SeverityLevel) ? "High" : req.SeverityLevel.Trim(),
            Status = "Initiated",
            InitiatedAt = DateTime.UtcNow,
            InitiatedBy = user.Username ?? user.UserId,
            TotalAffectedStock = balances.Sum(b => b.Quantity),
        };
        foreach (var b in balances)
        {
            recall.AffectedLots.Add(new RecallAffectedLot
            {
                CompanyId = companyId, WarehouseId = b.WarehouseId, LocationId = b.LocationId, ItemId = b.ItemId, BatchId = b.BatchId,
                BatchNumber = b.Batch?.Number, CurrentBalance = b.Quantity, StatusBefore = b.StockStatus?.Code, IsBlocked = false,
            });
        }
        var emails = await db.Customers.AsNoTracking()
            .Where(c => tree.Customers.Select(x => x.CustomerId).Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, c => c.ContactEmail, ct);
        foreach (var c in tree.Customers)
        {
            recall.Notifications.Add(new RecallNotification
            {
                CompanyId = companyId, RecipientCustomerId = c.CustomerId, ContactEmail = emails.GetValueOrDefault(c.CustomerId) ?? string.Empty,
                NotificationChannel = "Simulated", Status = "Pending", ShippedToCustomerQuantity = c.Quantity,
                SalesOrderId = c.SalesOrderId, OrderNumber = c.OrderNumber, BatchNumber = c.BatchNumber,
            });
        }
        db.BatchRecalls.Add(recall);
        await db.SaveChangesAsync(ct);
        return MapDto(recall);
    }

    public async Task BlockAndQuarantineAsync(Guid recallId, CancellationToken ct = default)
    {
        var recall = await Load(recallId, ct);
        if (recall.Status is not ("Initiated" or "Notified"))
            throw new AppException("recall_state", MessageKeys.RecallState, 409);
        var quarantine = await db.StockStatuses.AsNoTracking().FirstOrDefaultAsync(s => s.Code == StockStatus.Quarantined, ct)
            ?? throw new AppException("stock_status_missing", "Stock status Quarantined is not configured.", 500);

        var batchIds = recall.AffectedLots.Where(l => l.BatchId != null).Select(l => l.BatchId!.Value).Distinct().ToList();

        // Open allocations of the recalled batches are released first, so no order is picked from them; the orders need new stock.
        var open = await db.Allocations.Where(a => a.BatchId != null && batchIds.Contains(a.BatchId.Value) && a.Status == Domain.Outbound.AllocationStatus.Allocated).ToListAsync(ct);
        foreach (var allocation in open)
        {
            allocation.Cancel($"Recall {recall.RecallCode}");
            var line = await db.Set<Domain.Outbound.SalesOrderLine>().FirstOrDefaultAsync(l => l.Id == allocation.SalesOrderLineId, ct);
            line?.Deallocate(allocation.AllocatedQuantity);
            var held = await db.StockBalances.FirstOrDefaultAsync(b => b.LocationId == allocation.LocationId && b.ItemId == allocation.ItemId
                && b.BatchId == allocation.BatchId && b.AllocatedQuantity >= allocation.AllocatedQuantity, ct);
            held?.Deallocate(allocation.AllocatedQuantity);
        }
        if (open.Count > 0) await db.SaveChangesAsync(ct);

        // Every affected balance not already in quarantine moves there through the ledger (one status change per balance).
        var balances = await db.StockBalances.AsNoTracking().Include(s => s.StockStatus)
            .Where(s => s.BatchId != null && batchIds.Contains(s.BatchId.Value) && s.Quantity > 0 && s.StockStatusId != quarantine.Id)
            .ToListAsync(ct);
        foreach (var group in balances.GroupBy(b => b.WarehouseId))
        {
            var lines = group.Select(b => new PostStockItemRequest(b.ItemId, b.Quantity, b.UomId,
                BatchId: b.BatchId, FromWarehouseId: b.WarehouseId, ToWarehouseId: b.WarehouseId, FromLocationId: b.LocationId, ToLocationId: b.LocationId,
                FromStockStatusId: b.StockStatusId, ToStockStatusId: quarantine.Id, Reason: $"Recall {recall.RecallCode}", TransactionType: "StatusChange")).ToList();
            await posting.PostTransactionAsync(new PostStockRequest(
                TransactionNumber: $"{recall.RecallCode}-Q", TransactionType: "StatusChange",
                DocumentType: "Recall", DocumentRef: recall.RecallCode, Reason: $"Recall {recall.RecallCode}: {recall.Reason}",
                Items: lines), ct);
        }
        foreach (var batch in await db.Batches.Where(b => batchIds.Contains(b.Id)).ToListAsync(ct))
            batch.SetStatus("Recalled");
        foreach (var lot in recall.AffectedLots) lot.IsBlocked = true;
        recall.Status = recall.Status == "Notified" ? "Notified" : "Quarantined";
        recall.QuarantinedAt = DateTime.UtcNow;
        recall.QuarantinedBy = user.Username ?? user.UserId;
        await db.SaveChangesAsync(ct);
    }

    public async Task NotifyRecipientsAsync(Guid recallId, CancellationToken ct = default)
    {
        var recall = await Load(recallId, ct);
        if (recall.Status is not ("Initiated" or "Quarantined"))
            throw new AppException("recall_state", MessageKeys.RecallState, 409);

        // In-app: everyone whose role may see recalls (and the admin roles).
        var recipients = await db.UserRoles.AsNoTracking()
            .Where(ur => ur.Role.IsActive && ur.User.IsActive &&
                         (ur.Role.Code == "SYSTEM_ADMIN" || ur.Role.Code == "COMPANY_ADMIN" ||
                          ur.Role.Permissions.Any(p => !p.IsDeleted && p.Permission.Code.StartsWith("Recall."))))
            .Select(ur => ur.UserId).Distinct().ToListAsync(ct);
        var message = $"Recall {recall.RecallCode} of batch {recall.TargetBatchNumber}: {recall.Reason}. " +
                      $"{recall.TotalAffectedStock:0.##} units in stock, {recall.Notifications.Count} customer orders affected.";
        foreach (var userId in recipients)
            await notifications.SendNotificationAsync(new SendNotificationDto(userId, $"Recall {recall.RecallCode}", message, "Recall", NotificationSeverity.Critical), ct);

        // Customers: Simulated. No email or EDI leaves the system; the report shows them as simulated.
        foreach (var n in recall.Notifications) n.Status = "Sent (simulated)";
        recall.Status = "Notified";
        recall.NotifiedAt = DateTime.UtcNow;
        recall.NotifiedBy = user.Username ?? user.UserId;
        await db.SaveChangesAsync(ct);
    }

    public async Task CloseRecallAsync(Guid recallId, string approvalNotes, CancellationToken ct = default)
    {
        var recall = await Load(recallId, ct);
        if (string.IsNullOrWhiteSpace(approvalNotes) || approvalNotes.Trim().Length < 5)
            throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("notes", "required", MessageKeys.Required)]);
        if (recall.QuarantinedAt is null)
            throw new AppException("recall_state", MessageKeys.RecallState, 409);
        recall.Status = "Closed";
        recall.ClosedAt = DateTime.UtcNow;
        recall.ClosedBy = user.Username ?? user.UserId;
        recall.CloseNotes = approvalNotes.Trim();
        await db.SaveChangesAsync(ct);
    }

    public async Task<RecallStatusDto> GetStatusAsync(Guid recallId, CancellationToken ct = default) => MapDto(await Load(recallId, ct));

    public async Task<IReadOnlyList<RecallListItemDto>> ListAsync(CancellationToken ct = default) =>
        await db.BatchRecalls.AsNoTracking().OrderByDescending(r => r.InitiatedAt)
            .Select(r => new RecallListItemDto(r.Id, r.RecallCode, r.TargetBatchNumber, r.Status, r.SeverityLevel, r.InitiatedAt, r.TotalAffectedStock))
            .ToListAsync(ct);

    public async Task<RecallReportDto> GetReportAsync(Guid recallId, CancellationToken ct = default)
    {
        var r = await Load(recallId, ct);
        var locationIds = r.AffectedLots.Select(l => l.LocationId).Distinct().ToList();
        var warehouseIds = r.AffectedLots.Select(l => l.WarehouseId).Distinct().ToList();
        var itemIds = r.AffectedLots.Where(l => l.ItemId != null).Select(l => l.ItemId!.Value).Append(r.TargetItemId).Distinct().ToList();
        var locations = await db.Locations.AsNoTracking().Where(l => locationIds.Contains(l.Id)).ToDictionaryAsync(l => l.Id, l => l.Code, ct);
        var warehouses = await db.Warehouses.AsNoTracking().Where(w => warehouseIds.Contains(w.Id)).ToDictionaryAsync(w => w.Id, w => w.Code, ct);
        var items = await db.Items.AsNoTracking().Where(i => itemIds.Contains(i.Id)).ToDictionaryAsync(i => i.Id, i => i.Sku, ct);
        var customerIds = r.Notifications.Select(n => n.RecipientCustomerId).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, ct);
        var orderIds = r.Notifications.Where(n => n.SalesOrderId != null).Select(n => n.SalesOrderId!.Value).ToList();
        var orders = await db.SalesOrders.AsNoTracking().Where(o => orderIds.Contains(o.Id)).ToDictionaryAsync(o => o.Id, o => o.Status.ToString(), ct);

        return new RecallReportDto(
            r.Id, r.RecallCode, r.Status, r.Reason, r.SeverityLevel, r.TargetBatchNumber, items.GetValueOrDefault(r.TargetItemId),
            r.AffectedLots.Select(l => l.BatchNumber).Where(b => b != null).Select(b => b!).Append(r.TargetBatchNumber).Distinct().OrderBy(b => b).ToList(),
            r.InitiatedAt, r.InitiatedBy, r.QuarantinedAt, r.QuarantinedBy, r.NotifiedAt, r.NotifiedBy, r.ClosedAt, r.ClosedBy, r.CloseNotes,
            r.TotalAffectedStock,
            r.AffectedLots.Where(l => l.IsBlocked).Sum(l => l.CurrentBalance),
            r.AffectedLots.OrderBy(l => l.BatchNumber).ThenBy(l => locations.GetValueOrDefault(l.LocationId))
                .Select(l => new RecallLotDto(l.BatchNumber ?? r.TargetBatchNumber, l.ItemId is { } i ? items.GetValueOrDefault(i) ?? "" : "",
                    warehouses.GetValueOrDefault(l.WarehouseId) ?? "", locations.GetValueOrDefault(l.LocationId) ?? "", l.CurrentBalance, l.StatusBefore, l.IsBlocked))
                .ToList(),
            r.Notifications.OrderBy(n => n.OrderNumber)
                .Select(n => new RecallCustomerDto(customers.GetValueOrDefault(n.RecipientCustomerId)?.Code ?? "", customers.GetValueOrDefault(n.RecipientCustomerId)?.NameEn ?? "",
                    string.IsNullOrEmpty(n.ContactEmail) ? null : n.ContactEmail, n.OrderNumber, n.SalesOrderId is { } o ? orders.GetValueOrDefault(o) : null,
                    n.BatchNumber, n.ShippedToCustomerQuantity, n.NotificationChannel, n.Status))
                .ToList());
    }

    private async Task<BatchRecall> Load(Guid recallId, CancellationToken ct) =>
        await db.BatchRecalls.Include(r => r.AffectedLots).Include(r => r.Notifications).FirstOrDefaultAsync(r => r.Id == recallId, ct)
            ?? throw new NotFoundException("Recall", recallId);

    private static RecallStatusDto MapDto(BatchRecall r) =>
        new(r.Id, r.RecallCode, r.TargetBatchNumber, r.Status, r.TotalAffectedStock, r.TotalRecoveredStock, r.CompletionPercentage, r.AffectedLots.Count);
}
