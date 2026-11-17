using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Production;
using PerfumexWms.Domain.Production;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class ProductionWarehouseService : IProductionWarehouseService
{
    private readonly AppDbContext _db;

    public ProductionWarehouseService(AppDbContext db) => _db = db;

    public async Task<Guid> CreateIssueAsync(CreateProductionIssueRequest req, CancellationToken ct = default)
    {
        var issue = new ProductionIssue
        {
            WarehouseId = req.WarehouseId,
            ProductionOrderRef = req.ProductionOrderRef,
            IssueNumber = $"P-ISS-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            Status = "Issued",
            IssuedAt = DateTime.UtcNow,
            IssuedByUserId = "WMS_OPERATOR"
        };

        foreach (var l in req.Lines)
        {
            issue.Lines.Add(new ProductionIssueLine
            {
                ItemId = l.ItemId,
                BatchId = l.BatchId,
                SourceLocationId = l.LocationId,
                RequestedQuantity = l.Quantity,
                IssuedQuantity = l.Quantity
            });
        }

        _db.Set<ProductionIssue>().Add(issue);
        await _db.SaveChangesAsync(ct);
        return issue.Id;
    }

    public async Task<Guid> CreateReturnAsync(CreateProductionReturnRequest req, CancellationToken ct = default)
    {
        var ret = new ProductionReturn
        {
            WarehouseId = req.WarehouseId,
            ProductionOrderRef = req.ProductionOrderRef,
            ReturnNumber = $"P-RET-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            ReturnReason = req.ReturnReason,
            Status = "PendingInspection"
        };

        foreach (var l in req.Lines)
        {
            ret.Lines.Add(new ProductionReturnLine
            {
                ItemId = l.ItemId,
                BatchId = l.BatchId,
                ReturnedQuantity = l.Quantity,
                ItemCondition = l.Condition
            });
        }

        _db.Set<ProductionReturn>().Add(ret);
        await _db.SaveChangesAsync(ct);
        return ret.Id;
    }

    public async Task<Guid> CreateReceiptAsync(CreateProductionReceiptRequest req, CancellationToken ct = default)
    {
        var receipt = new ProductionReceipt
        {
            WarehouseId = req.WarehouseId,
            ProductionOrderRef = req.ProductionOrderRef,
            ReceiptNumber = $"P-REC-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            Status = "InQC"
        };

        foreach (var l in req.Lines)
        {
            receipt.Lines.Add(new ProductionReceiptLine
            {
                FinishedItemId = l.FinishedItemId,
                BatchNumber = l.BatchNumber,
                ReceivedQuantity = l.Quantity,
                ExpiryDate = l.ExpiryDate,
                QcLocationId = l.QcLocationId
            });
        }

        _db.Set<ProductionReceipt>().Add(receipt);
        await _db.SaveChangesAsync(ct);
        return receipt.Id;
    }

    public async Task<List<ProductionSummaryDto>> ListOperationsAsync(Guid warehouseId, CancellationToken ct = default)
    {
        var issues = await _db.Set<ProductionIssue>().Where(x => x.WarehouseId == warehouseId).Select(x => new ProductionSummaryDto("Issue", x.ProductionOrderRef, x.Status, x.Lines.Count)).ToListAsync(ct);
        var receipts = await _db.Set<ProductionReceipt>().Where(x => x.WarehouseId == warehouseId).Select(x => new ProductionSummaryDto("Receipt", x.ProductionOrderRef, x.Status, x.Lines.Count)).ToListAsync(ct);
        return issues.Concat(receipts).ToList();
    }
}
