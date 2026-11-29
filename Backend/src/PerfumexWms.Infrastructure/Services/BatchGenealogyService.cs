using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Domain.Production;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>tasks20 T129 (F28): raw lot, finished batch and customers on one page; see <see cref="BatchGenealogyDto"/>.</summary>
public sealed class BatchGenealogyService(AppDbContext db) : IBatchGenealogyService
{
    public async Task<BatchGenealogyDto> GetAsync(Guid batchId, CancellationToken ct = default)
    {
        var batch = await db.Batches.AsNoTracking().Include(b => b.Item).FirstOrDefaultAsync(b => b.Id == batchId, ct)
            ?? throw new NotFoundException("Batch", batchId);

        // Production orders this batch went into (as raw material) and came out of (as a finished batch).
        var issuedAsRaw = await (from line in db.Set<ProductionIssueLine>().AsNoTracking()
                                 join issue in db.Set<ProductionIssue>().AsNoTracking() on line.ProductionIssueId equals issue.Id
                                 where line.BatchId == batch.Id
                                 select issue.ProductionOrderRef).Distinct().ToListAsync(ct);
        var receivedAsFinished = await (from line in db.Set<ProductionReceiptLine>().AsNoTracking()
                                        join receipt in db.Set<ProductionReceipt>().AsNoTracking() on line.ProductionReceiptId equals receipt.Id
                                        where line.FinishedItemId == batch.ItemId && line.BatchNumber == batch.Number
                                        select receipt.ProductionOrderRef).Distinct().ToListAsync(ct);

        // Raw lots issued to the orders that made this batch.
        var rawRows = await (from line in db.Set<ProductionIssueLine>().AsNoTracking()
                             join issue in db.Set<ProductionIssue>().AsNoTracking() on line.ProductionIssueId equals issue.Id
                             where receivedAsFinished.Contains(issue.ProductionOrderRef) && line.BatchId != null
                             select new { line.BatchId, issue.ProductionOrderRef, line.IssuedQuantity, issue.IssueNumber }).ToListAsync(ct);
        // Finished batches received from the orders this batch was issued to.
        var finishedRows = await (from line in db.Set<ProductionReceiptLine>().AsNoTracking()
                                  join receipt in db.Set<ProductionReceipt>().AsNoTracking() on line.ProductionReceiptId equals receipt.Id
                                  where issuedAsRaw.Contains(receipt.ProductionOrderRef)
                                  select new { line.FinishedItemId, line.BatchNumber, receipt.ProductionOrderRef, line.ReceivedQuantity, receipt.ReceiptNumber }).ToListAsync(ct);

        var rawIds = rawRows.Select(r => r.BatchId!.Value).Distinct().ToList();
        var finishedKeys = finishedRows.Select(r => (r.FinishedItemId, r.BatchNumber)).Distinct().ToList();
        var finishedItemIds = finishedKeys.Select(k => k.FinishedItemId).Distinct().ToList();
        var related = await db.Batches.AsNoTracking().Include(b => b.Item)
            .Where(b => rawIds.Contains(b.Id) || finishedItemIds.Contains(b.ItemId))
            .ToListAsync(ct);
        var finishedBatches = related.Where(b => finishedKeys.Contains((b.ItemId, b.Number))).ToList();

        var rawLots = rawRows
            .Select(r => new GenealogyLinkDto(Dto(related.First(b => b.Id == r.BatchId)), r.ProductionOrderRef, r.IssuedQuantity, r.IssueNumber))
            .ToList();
        var finished = finishedRows
            .Where(r => finishedBatches.Any(b => b.ItemId == r.FinishedItemId && b.Number == r.BatchNumber))
            .Select(r => new GenealogyLinkDto(Dto(finishedBatches.First(b => b.ItemId == r.FinishedItemId && b.Number == r.BatchNumber)), r.ProductionOrderRef, r.ReceivedQuantity, r.ReceiptNumber))
            .ToList();

        // Customers: orders holding this batch or a finished batch made from it (allocations that are not cancelled).
        var customerBatchIds = finishedBatches.Select(b => b.Id).Append(batch.Id).Distinct().ToList();
        var customers = await (from allocation in db.Allocations.AsNoTracking()
                               join order in db.SalesOrders.AsNoTracking() on allocation.SalesOrderId equals order.Id
                               join customer in db.Customers.AsNoTracking() on order.CustomerId equals customer.Id
                               join held in db.Batches.AsNoTracking() on allocation.BatchId equals held.Id
                               where allocation.BatchId != null && customerBatchIds.Contains(allocation.BatchId.Value) && allocation.Status != AllocationStatus.Cancelled
                               select new { customer.Id, customer.Code, customer.NameEn, OrderId = order.Id, order.OrderNumber, order.Status, held.Number, allocation.AllocatedQuantity })
                              .ToListAsync(ct);

        return new BatchGenealogyDto(
            Dto(batch),
            issuedAsRaw.Concat(receivedAsFinished).Distinct().OrderBy(x => x).ToList(),
            rawLots,
            finished,
            customers
                .GroupBy(c => (c.Id, c.OrderId, c.Number))
                .Select(g => new GenealogyCustomerDto(g.Key.Id, g.First().Code, g.First().NameEn, g.Key.OrderId, g.First().OrderNumber, g.First().Status.ToString(), g.Key.Number, g.Sum(x => x.AllocatedQuantity)))
                .OrderBy(c => c.CustomerName).ThenBy(c => c.OrderNumber)
                .ToList());
    }

    private static GenealogyBatchDto Dto(Batch b) =>
        new(b.Id, b.Number, b.ItemId, b.Item?.Sku ?? string.Empty, b.Item?.NameEn ?? string.Empty, b.ExpiryDate, b.QcStatus, b.Status);
}
