using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Production;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Production;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// Production warehouse: raw material issued to production and finished goods received from it. Both move stock through the
/// stock posting service and the ledger (tasks20 T129; v1 only wrote the documents, so no stock moved and no finished batch
/// existed). A finished batch is received in quarantine: releasing it is a person's quality decision (T133).
/// </summary>
public class ProductionWarehouseService : IProductionWarehouseService
{
    private readonly AppDbContext _db;
    private readonly IStockPostingService _posting;
    private readonly ICurrentUser _user;

    public ProductionWarehouseService(AppDbContext db, IStockPostingService posting, ICurrentUser user)
    {
        _db = db;
        _posting = posting;
        _user = user;
    }

    public async Task<Guid> CreateIssueAsync(CreateProductionIssueRequest req, CancellationToken ct = default)
    {
        var warehouse = await _db.Warehouses.AsNoTracking().FirstOrDefaultAsync(w => w.Id == req.WarehouseId, ct)
            ?? throw new NotFoundException("Warehouse", req.WarehouseId);
        if (string.IsNullOrWhiteSpace(req.ProductionOrderRef))
            throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("productionOrderRef", "required", MessageKeys.Required)]);
        if (req.Lines is not { Count: > 0 })
            throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("lines", "required", MessageKeys.Required)]);

        var available = await _db.StockStatuses.AsNoTracking().FirstOrDefaultAsync(x => x.Code == StockStatus.Available, ct)
            ?? throw new AppException("stock_status_missing", "Stock status Available is not configured.", 500);
        var issue = new ProductionIssue
        {
            CompanyId = warehouse.CompanyId,
            WarehouseId = req.WarehouseId,
            ProductionOrderRef = req.ProductionOrderRef.Trim(),
            IssueNumber = $"P-ISS-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            Status = "Issued",
            IssuedAt = DateTime.UtcNow,
            IssuedByUserId = _user.UserId,
        };

        var postings = new List<PostStockItemRequest>();
        foreach (var l in req.Lines)
        {
            var item = await _db.Items.AsNoTracking().FirstOrDefaultAsync(i => i.Id == l.ItemId, ct) ?? throw new NotFoundException("Item", l.ItemId);
            issue.Lines.Add(new ProductionIssueLine
            {
                CompanyId = warehouse.CompanyId,
                ItemId = l.ItemId,
                BatchId = l.BatchId,
                SourceLocationId = l.LocationId,
                RequestedQuantity = l.Quantity,
                IssuedQuantity = l.Quantity,
            });
            postings.Add(new PostStockItemRequest(l.ItemId, l.Quantity, item.BaseUomId, BatchId: l.BatchId,
                FromWarehouseId: req.WarehouseId, FromLocationId: l.LocationId, FromStockStatusId: available.Id, TransactionType: "Issue"));
        }

        // The raw material leaves stock through the ledger first (the posting service checks the batch and the quantity and
        // refuses before anything is written); the issue document is saved only after the stock moved.
        await _posting.PostTransactionAsync(new PostStockRequest(
            TransactionNumber: issue.IssueNumber, TransactionType: "Issue", DocumentType: "ProductionIssue", DocumentRef: issue.IssueNumber,
            Reason: $"Issued to production order {issue.ProductionOrderRef}", Items: postings), ct);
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
        var warehouse = await _db.Warehouses.AsNoTracking().FirstOrDefaultAsync(w => w.Id == req.WarehouseId, ct)
            ?? throw new NotFoundException("Warehouse", req.WarehouseId);
        if (string.IsNullOrWhiteSpace(req.ProductionOrderRef))
            throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("productionOrderRef", "required", MessageKeys.Required)]);
        if (req.Lines is not { Count: > 0 })
            throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("lines", "required", MessageKeys.Required)]);
        // Receipt quarantine is UnderInspection, as for supplier receipts: only a person's quality decision releases it (T133).
        var quarantine = await _db.StockStatuses.AsNoTracking().FirstOrDefaultAsync(x => x.Code == StockStatus.UnderInspection, ct)
            ?? throw new AppException("stock_status_missing", "Stock status UnderInspection is not configured.", 500);

        var receipt = new ProductionReceipt
        {
            CompanyId = warehouse.CompanyId,
            WarehouseId = req.WarehouseId,
            ProductionOrderRef = req.ProductionOrderRef.Trim(),
            ReceiptNumber = $"P-REC-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            Status = "InQC",
        };

        var postings = new List<PostStockItemRequest>();
        foreach (var l in req.Lines)
        {
            var item = await _db.Items.AsNoTracking().FirstOrDefaultAsync(i => i.Id == l.FinishedItemId, ct) ?? throw new NotFoundException("Item", l.FinishedItemId);
            if (string.IsNullOrWhiteSpace(l.BatchNumber))
                throw new AppException("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError("lines.batchNumber", "required", MessageKeys.Required)]);
            var number = l.BatchNumber.Trim().ToUpperInvariant();
            // The finished batch: made by this receipt, or the same batch number of this item received before.
            var batch = await _db.Batches.FirstOrDefaultAsync(b => b.ItemId == item.Id && b.Number == number, ct);
            if (batch is null)
            {
                batch = new Batch(number, item.Id, brandId: item.BrandId, manufacturingDate: DateTime.UtcNow.Date, expiryDate: l.ExpiryDate,
                    receivingDate: DateTime.UtcNow, qcStatus: "Pending", notes: $"Produced under {receipt.ProductionOrderRef}");
                _db.Batches.Add(batch);
            }
            receipt.Lines.Add(new ProductionReceiptLine
            {
                CompanyId = warehouse.CompanyId,
                FinishedItemId = l.FinishedItemId,
                BatchNumber = number,
                ManufacturingDate = DateTime.UtcNow.Date,
                ReceivedQuantity = l.Quantity,
                ExpiryDate = l.ExpiryDate,
                QcLocationId = l.QcLocationId,
            });
            postings.Add(new PostStockItemRequest(item.Id, l.Quantity, item.BaseUomId, BatchId: batch.Id,
                ToWarehouseId: req.WarehouseId, ToLocationId: l.QcLocationId, ToStockStatusId: quarantine.Id, TransactionType: "Receipt"));
        }

        // New finished batches are saved first (the posting checks the batch exists); then the stock enters quarantine at the
        // QC location through the ledger; the receipt document is saved after the stock moved.
        await _db.SaveChangesAsync(ct);
        await _posting.PostTransactionAsync(new PostStockRequest(
            TransactionNumber: receipt.ReceiptNumber, TransactionType: "Receipt", DocumentType: "ProductionReceipt", DocumentRef: receipt.ReceiptNumber,
            Reason: $"Received from production order {receipt.ProductionOrderRef}", Items: postings), ct);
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
