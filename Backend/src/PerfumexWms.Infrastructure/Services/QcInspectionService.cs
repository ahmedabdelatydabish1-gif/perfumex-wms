using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Quality;
using PerfumexWms.Domain.Quality;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class QcInspectionService : IQcInspectionService
{
    private readonly AppDbContext _db;
    private readonly IStockStatusService _statusService;
    private readonly IStockPostingService _stockPosting;
    private readonly ISupplierReturnService _supplierReturns;
    private readonly PerfumexWms.Application.Abstractions.ICurrentUser? _currentUser;

    public QcInspectionService(
        AppDbContext db,
        IStockStatusService statusService,
        IStockPostingService stockPosting,
        ISupplierReturnService supplierReturns,
        PerfumexWms.Application.Abstractions.ICurrentUser? currentUser = null)
    {
        _currentUser = currentUser;
        _db = db;
        _statusService = statusService;
        _stockPosting = stockPosting;
        _supplierReturns = supplierReturns;
    }

    public async Task<QcInspectionDto> CreateInspectionFromGrnAsync(CreateInspectionFromGrnRequest request, CancellationToken cancellationToken = default)
    {
        var grn = await _db.Grns.Include(g => g.Lines).FirstOrDefaultAsync(g => g.Id == request.GrnId, cancellationToken)
            ?? throw new AppException("grn_not_found", "GRN not found.", 404);

        var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == request.ItemId, cancellationToken)
            ?? throw new AppException("item_not_found", "Item not found.", 404);

        var line = grn.Lines.FirstOrDefault(l => l.ItemId == request.ItemId && (!request.BatchId.HasValue || l.BatchId == request.BatchId))
            ?? grn.Lines.FirstOrDefault(l => l.ItemId == request.ItemId);

        var receivedQty = line?.ReceivedQuantity ?? 1m;

        // Choose the checklist: one made for this brand or category first, then the one for the item's kind (raw material,
        // component, cosmetics, finished fragrance; tasks20 T134). v1 fell back to the perfume bottle checklist for every item.
        var productTypeCode = await _db.ProductTypes.Where(p => p.Id == item.ProductTypeId).Select(p => p.Code).FirstOrDefaultAsync(cancellationToken);
        var target = QcTemplateService.TargetForProductType(productTypeCode);
        if (!await _db.QcInspectionTemplates.AnyAsync(t => t.TargetType == target, cancellationToken))
            await new QcTemplateService(_db).SeedDefaultChecklistsAsync(cancellationToken);
        var template = await _db.QcInspectionTemplates
            .Include(t => t.Checklists).ThenInclude(c => c.Items)
            .Include(t => t.SamplingRules)
            .FirstOrDefaultAsync(t => (t.TargetBrandId != null && t.TargetBrandId == item.BrandId) || (t.TargetCategoryId != null && t.TargetCategoryId == item.CategoryId), cancellationToken)
            ?? await _db.QcInspectionTemplates.Include(t => t.Checklists).ThenInclude(c => c.Items).Include(t => t.SamplingRules)
                .FirstOrDefaultAsync(t => t.TargetType == target && t.ApprovalStatus == "Approved", cancellationToken)
            ?? await _db.QcInspectionTemplates.Include(t => t.Checklists).ThenInclude(c => c.Items).Include(t => t.SamplingRules)
                .FirstOrDefaultAsync(t => t.Code == "QC-PERFUME-V1", cancellationToken)
            ?? await _db.QcInspectionTemplates.Include(t => t.Checklists).ThenInclude(c => c.Items).Include(t => t.SamplingRules)
                .FirstOrDefaultAsync(cancellationToken);

        if (template == null)
        {
            template = new QcInspectionTemplate("QC-PERFUME-V1", "Standard Perfume & Fragrance Inspection", "Fragrance", "1.0", DateTime.UtcNow);
            var chk = new QcChecklist(template.Id, "Visual & Integrity", 1);
            chk.AddItem("Cap & Atomizer Seal", "Ensure no leakage and proper crimp", true, false, "PassFail");
            chk.AddItem("Batch Code Match", "Verify bottle and box lot number match", true, false, "PassFail");
            chk.AddItem("Packaging & Cellophane", "Verify no scuffs, tears, or tampering", false, false, "PassFail");
            chk.AddItem("Fill Level Consistency", "Check meniscus level against master sample", true, false, "PassFail");
            template.AddChecklist(chk);
            template.AddSamplingRule(new QcSamplingRule(template.Id, "Percentage", 10m, 1, 10, "10% sample check"));
            _db.QcInspectionTemplates.Add(template);
            await _db.SaveChangesAsync(cancellationToken);
        }

        // Compute sample size based on sampling rule (P9-03, P9-06)
        int sampleSize = 1;
        var rule = template.SamplingRules.FirstOrDefault();
        if (rule != null)
        {
            sampleSize = rule.Strategy switch
            {
                "Full100Percent" => (int)receivedQty,
                "FixedCount" => Math.Max(rule.MinSampleSize, (int)rule.ParameterValue),
                "Percentage" => Math.Max(rule.MinSampleSize, (int)Math.Ceiling(receivedQty * (rule.ParameterValue / 100m))),
                _ => Math.Max(1, rule.MinSampleSize)
            };
            if (rule.MaxSampleSize.HasValue && sampleSize > rule.MaxSampleSize.Value)
            {
                sampleSize = rule.MaxSampleSize.Value;
            }
        }
        if (sampleSize > receivedQty) sampleSize = (int)receivedQty;

        var count = await _db.QcInspections.CountAsync(cancellationToken);
        var inspectionNumber = $"QC-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D4}";

        var inspection = new QcInspection(
            inspectionNumber,
            grn.Id,
            template.Id,
            item.Id,
            receivedQty,
            sampleSize,
            request.BatchId,
            request.InspectorUserId,
            request.Notes);

        _db.QcInspections.Add(inspection);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetInspectionByIdAsync(inspection.Id, cancellationToken);
    }

    public async Task<QcInspectionDto> RecordResultsAsync(RecordInspectionResultsRequest request, CancellationToken cancellationToken = default)
    {
        var inspection = await _db.QcInspections
            .Include(x => x.Lines)
            .FirstOrDefaultAsync(x => x.Id == request.InspectionId, cancellationToken)
            ?? throw new AppException("inspection_not_found", "QC Inspection not found.", 404);

        // Live sum validation (P9-09, P9-16): Accepted + Rejected + Quarantined MUST equal TotalReceivedQuantity
        if (inspection.Outcome != "Pending")
            throw new AppException("inspection_already_completed", "QC results have already been recorded for this inspection.", 400);

        var supplierReturnQuantity = request.SupplierReturnLines?.Where(line => line.Quantity > 0).Sum(line => line.Quantity) ?? 0;
        if (supplierReturnQuantity > request.RejectedQuantity)
            throw new AppException("supplier_return_exceeds_rejected", "Supplier-return quantity cannot exceed the rejected QC quantity.", 400);

        var hasSupplierReturnLines = request.SupplierReturnLines?.Any(line => line.Quantity > 0) == true;
        var totalSplit = request.AcceptedQuantity + request.RejectedQuantity + request.QuarantinedQuantity;
        if (totalSplit != inspection.TotalReceivedQuantity)
        {
            throw new AppException("qc_quantity_sum_mismatch",
                $"Quantity split sum ({totalSplit}) does not equal total received quantity ({inspection.TotalReceivedQuantity}).", 400);
        }

        foreach (var r in request.ChecklistResults)
        {
            var itemGuid = Guid.TryParse(r.ChecklistItemId, out var parsed) && parsed != Guid.Empty
                ? parsed
                : Guid.NewGuid();
            inspection.AddChecklistResult(itemGuid, r.Passed, r.Notes, r.PhotoUrl);
        }

        inspection.RecordQuantitiesSplit(
            request.AcceptedQuantity,
            request.RejectedQuantity,
            request.QuarantinedQuantity,
            request.Outcome,
            request.RequiresApproval);

        // Update Stock Statuses based on split (P9-07, P9-08)
        var grn = await _db.Grns
            .Include(g => g.Lines)
            .FirstOrDefaultAsync(g => g.Id == inspection.GrnId, cancellationToken);
        if (grn is null && hasSupplierReturnLines)
            throw new AppException("supplier_return_missing_grn", "The original GRN was not found; a supplier return cannot be created.", 400);

        if (grn != null)
        {
            var balances = await _db.StockBalances
                .Where(b => b.WarehouseId == grn.WarehouseId && b.ItemId == inspection.ItemId && (!inspection.BatchId.HasValue || b.BatchId == inspection.BatchId))
                .ToListAsync(cancellationToken);

            var availableStatus = await _db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "Available", cancellationToken);
            var rejectedStatus = await _db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "Rejected", cancellationToken);
            var quarantinedStatus = await _db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "Quarantined", cancellationToken);

            // Record Quarantine records for rejected/quarantined portions (P9-05)
            if (request.QuarantinedQuantity > 0 || request.RejectedQuantity > 0)
            {
                var loc = balances.FirstOrDefault()?.LocationId ?? Guid.Empty;
                var uom = balances.FirstOrDefault()?.UomId ?? Guid.Empty;

                if (request.QuarantinedQuantity > 0)
                {
                    _db.QuarantineRecords.Add(new QuarantineRecord(
                        grn.WarehouseId, loc, inspection.ItemId, request.QuarantinedQuantity, uom,
                        "QC Inspection Quarantine Split", inspection.BatchId, null, inspection.Id));
                }
                if (request.RejectedQuantity > 0)
                {
                    _db.QuarantineRecords.Add(new QuarantineRecord(
                        grn.WarehouseId, loc, inspection.ItemId, request.RejectedQuantity, uom,
                        "QC Inspection Rejection", inspection.BatchId, null, inspection.Id));
                }
            }

            // Move the inspected units out of UnderInspection into their result status (Available / Rejected / Quarantined)
            await ReleaseInspectedStockAsync(inspection, grn.WarehouseId, request, cancellationToken);

            var returnLines = request.SupplierReturnLines?
                .Where(line => line.Quantity > 0)
                .ToList() ?? new List<RecordSupplierReturnLine>();
            if (returnLines.Count > 0)
            {
                var targetSupplierId = request.SupplierId ?? grn.SupplierId;
                if (!targetSupplierId.HasValue || targetSupplierId.Value == Guid.Empty)
                    throw new AppException("supplier_return_missing_supplier", "The original GRN has no supplier; a supplier return cannot be created.", 400);

                var grnLine = grn.Lines.FirstOrDefault(line =>
                    line.ItemId == inspection.ItemId && line.BatchId == inspection.BatchId);
                grnLine ??= grn.Lines.FirstOrDefault(line => line.ItemId == inspection.ItemId);
                if (grnLine is null)
                    throw new AppException("supplier_return_missing_grn_line", "The inspected item was not found on the original GRN.", 400);

                var sourceLocationId = grnLine.DestinationLocationId;
                if (!sourceLocationId.HasValue)
                {
                    sourceLocationId = await _db.StockBalances
                        .Where(b => b.WarehouseId == grn.WarehouseId
                            && b.ItemId == inspection.ItemId
                            && (!inspection.BatchId.HasValue || b.BatchId == inspection.BatchId)
                            && b.Quantity > 0)
                        .OrderByDescending(b => b.Quantity)
                        .Select(b => (Guid?)b.LocationId)
                        .FirstOrDefaultAsync(cancellationToken);
                }

                var returnNotes = $"Created automatically from QC inspection {inspection.InspectionNumber}";
                await _supplierReturns.RequestReturnAsync(new CreateSupplierReturnRequest(
                    targetSupplierId.Value,
                    grn.WarehouseId,
                    grn.Id,
                    "FAILED_QC",
                    returnNotes,
                    returnLines.Select(line => new CreateSupplierReturnLineRequest(
                        inspection.ItemId,
                        line.Quantity,
                        grnLine.UomId,
                        inspection.BatchId,
                        SourceLocationId: sourceLocationId,
                        Reason: line.Reason)).ToList()),
                    cancellationToken);
            }
        }

        await _db.SaveChangesAsync(cancellationToken);

        return await GetInspectionByIdAsync(inspection.Id, cancellationToken);
    }

    private async Task ReleaseInspectedStockAsync(
        QcInspection inspection,
        Guid warehouseId,
        RecordInspectionResultsRequest request,
        CancellationToken cancellationToken)
    {
        var splits = new (string StatusCode, decimal Quantity)[]
        {
            ("Available", request.AcceptedQuantity),
            ("Rejected", request.RejectedQuantity),
            ("Quarantined", request.QuarantinedQuantity)
        };

        if (splits.All(s => s.Quantity <= 0))
        {
            return;
        }

        var underInspectionStatus = await _db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "UnderInspection", cancellationToken)
            ?? throw new AppException("stock_status_missing", "UnderInspection stock status is not configured.", 500);

        var held = await _db.StockBalances
            .Where(b => b.WarehouseId == warehouseId
                && b.ItemId == inspection.ItemId
                && b.StockStatusId == underInspectionStatus.Id
                && b.Quantity > 0
                && (!inspection.BatchId.HasValue || b.BatchId == inspection.BatchId))
            .OrderBy(b => b.Id)
            .ToListAsync(cancellationToken);

        // Allocate every split against the under-inspection balances first, so nothing is posted unless all of it fits
        var left = held.Select(b => b.Quantity).ToArray();
        var items = new List<PostStockItemRequest>();

        foreach (var (statusCode, quantity) in splits)
        {
            if (quantity <= 0)
            {
                continue;
            }

            var toStatus = await _db.StockStatuses.FirstOrDefaultAsync(s => s.Code == statusCode, cancellationToken)
                ?? throw new AppException("stock_status_missing", $"{statusCode} stock status is not configured.", 500);

            decimal need = quantity;
            for (var i = 0; i < held.Count && need > 0; i++)
            {
                if (left[i] <= 0)
                {
                    continue;
                }

                var take = Math.Min(left[i], need);
                left[i] -= take;
                need -= take;

                var bal = held[i];
                items.Add(new PostStockItemRequest(
                    ItemId: bal.ItemId,
                    Quantity: take,
                    UomId: bal.UomId,
                    ProductVariantId: bal.ProductVariantId,
                    BatchId: bal.BatchId,
                    SerialId: bal.SerialId,
                    FromWarehouseId: bal.WarehouseId,
                    ToWarehouseId: bal.WarehouseId,
                    FromLocationId: bal.LocationId,
                    ToLocationId: bal.LocationId,
                    FromStockStatusId: underInspectionStatus.Id,
                    ToStockStatusId: toStatus.Id,
                    Reason: $"QC result: {statusCode}"));
            }

            if (need > 0)
            {
                throw new AppException(
                    "qc_stock_not_under_inspection",
                    $"Only part of the {quantity} units marked '{statusCode}' is still under inspection at the receiving location. Check the stock balances before recording this result.",
                    409);
            }
        }

        if (items.Count == 0)
        {
            return;
        }

        // One transaction for the whole split, so it posts completely or not at all. Re-recording the same inspection cannot release stock twice.
        await _stockPosting.PostTransactionAsync(new PostStockRequest(
            TransactionNumber: $"QCR-{inspection.Id:N}",
            TransactionType: "StatusChange",
            DocumentType: "QCInspection",
            DocumentRef: inspection.Id.ToString(),
            Reason: "QC inspection result release",
            Items: items), cancellationToken);
    }

    public async Task<QcInspectionDto> ApproveConditionalReleaseAsync(Guid inspectionId, CancellationToken cancellationToken = default)
    {
        var inspection = await _db.QcInspections.FirstOrDefaultAsync(x => x.Id == inspectionId, cancellationToken)
            ?? throw new AppException("inspection_not_found", "QC Inspection not found.", 404);

        // The person who approves (v1 wrote the fixed text "QualityManager"): quality release is a person's decision (rule 5).
        var approver = _currentUser?.Username ?? _currentUser?.UserId;
        if (string.IsNullOrWhiteSpace(approver) || approver == "system")
            throw new AppException("permission-denied", PerfumexWms.Application.Localization.MessageKeys.PermissionDenied, 403);
        inspection.ApproveConditionalRelease(approver);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetInspectionByIdAsync(inspectionId, cancellationToken);
    }

    public async Task<QcInspectionDto> GetInspectionByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var insp = await _db.QcInspections
            .Include(x => x.Lines)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new AppException("inspection_not_found", "Inspection not found.", 404);

        var grn = await _db.Grns.Include(g => g.Supplier).FirstOrDefaultAsync(g => g.Id == insp.GrnId, cancellationToken);
        var tmpl = await _db.QcInspectionTemplates.FirstOrDefaultAsync(t => t.Id == insp.TemplateId, cancellationToken);
        var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == insp.ItemId, cancellationToken);
        var batch = insp.BatchId.HasValue ? await _db.Batches.FirstOrDefaultAsync(b => b.Id == insp.BatchId.Value, cancellationToken) : null;

        var lineDtos = new List<QcInspectionLineDto>();
        foreach (var l in insp.Lines)
        {
            var chk = await _db.QcChecklistItems.FirstOrDefaultAsync(c => c.Id == l.ChecklistItemId, cancellationToken);
            lineDtos.Add(new QcInspectionLineDto(l.Id, l.InspectionId, l.ChecklistItemId, chk?.CheckpointName, l.Passed, l.Notes, l.PhotoUrl));
        }

        var supplierDisplayName = grn?.Supplier?.NameAr ?? grn?.Supplier?.NameEn ?? grn?.Supplier?.Code;

        return new QcInspectionDto(
            insp.Id, insp.InspectionNumber, insp.GrnId, grn?.GrnNumber, insp.TemplateId, tmpl?.Name,
            insp.ItemId, item?.Sku, item?.NameEn, insp.BatchId, batch?.Number,
            insp.TotalReceivedQuantity, insp.SampleSize, insp.AcceptedQuantity, insp.RejectedQuantity,
            insp.QuarantinedQuantity, insp.Outcome, insp.InspectorUserId, insp.CompletedAt,
            insp.RequiresApprovalForRelease, insp.ApprovedByUserId, insp.ApprovedAt, insp.Notes, lineDtos,
            grn?.SupplierId, supplierDisplayName);
    }

    public async Task<IReadOnlyList<QcInspectionDto>> GetInspectionsAsync(Guid? grnId = null, string? outcome = null, CancellationToken cancellationToken = default)
    {
        var query = _db.QcInspections.AsQueryable();
        if (grnId.HasValue && grnId != Guid.Empty) query = query.Where(x => x.GrnId == grnId);
        if (!string.IsNullOrWhiteSpace(outcome)) query = query.Where(x => x.Outcome == outcome);

        var list = await query.OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync(cancellationToken);

        if (!list.Any() && !grnId.HasValue && string.IsNullOrWhiteSpace(outcome))
        {
            var postedGrns = await _db.Grns.Include(g => g.Lines).Where(g => g.PostingStatus == "Posted").Take(5).ToListAsync(cancellationToken);
            if (postedGrns.Any())
            {
                foreach (var g in postedGrns)
                {
                    foreach (var l in g.Lines)
                    {
                        try
                        {
                            await CreateInspectionFromGrnAsync(new CreateInspectionFromGrnRequest(g.Id, l.ItemId, l.BatchId), cancellationToken);
                        }
                        catch
                        {
                            // ignore
                        }
                    }
                }
                list = await query.OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync(cancellationToken);
            }
        }

        var dtos = new List<QcInspectionDto>();
        foreach (var insp in list)
        {
            dtos.Add(await GetInspectionByIdAsync(insp.Id, cancellationToken));
        }
        return dtos;
    }
}
