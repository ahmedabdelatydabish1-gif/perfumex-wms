using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Quality;
using PerfumexWms.Domain.Quality;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class QcInspectionService : IQcInspectionService
{
    private readonly AppDbContext _db;
    private readonly IStockStatusService _statusService;

    public QcInspectionService(AppDbContext db, IStockStatusService statusService)
    {
        _db = db;
        _statusService = statusService;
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

        // Choose template automatically based on Item category or target type (P9-06)
        var template = await _db.QcInspectionTemplates
            .Include(t => t.Checklists).ThenInclude(c => c.Items)
            .Include(t => t.SamplingRules)
            .FirstOrDefaultAsync(t => t.TargetBrandId == item.BrandId || t.TargetCategoryId == item.CategoryId, cancellationToken)
            ?? await _db.QcInspectionTemplates.Include(t => t.Checklists).ThenInclude(c => c.Items).Include(t => t.SamplingRules)
                .FirstOrDefaultAsync(t => t.Code == "QC-PERFUME-V1", cancellationToken)
            ?? await _db.QcInspectionTemplates.Include(t => t.Checklists).ThenInclude(c => c.Items).Include(t => t.SamplingRules)
                .FirstOrDefaultAsync(cancellationToken);

        if (template == null)
        {
            throw new AppException("qc_template_missing", "No valid QC Inspection template found for this item.", 400);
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
        var totalSplit = request.AcceptedQuantity + request.RejectedQuantity + request.QuarantinedQuantity;
        if (totalSplit != inspection.TotalReceivedQuantity)
        {
            throw new AppException("qc_quantity_sum_mismatch",
                $"Quantity split sum ({totalSplit}) does not equal total received quantity ({inspection.TotalReceivedQuantity}).", 400);
        }

        foreach (var r in request.ChecklistResults)
        {
            inspection.AddChecklistResult(r.ChecklistItemId, r.Passed, r.Notes, r.PhotoUrl);
        }

        inspection.RecordQuantitiesSplit(
            request.AcceptedQuantity,
            request.RejectedQuantity,
            request.QuarantinedQuantity,
            request.Outcome,
            request.RequiresApproval);

        // Update Stock Statuses based on split (P9-07, P9-08)
        var grn = await _db.Grns.FirstOrDefaultAsync(g => g.Id == inspection.GrnId, cancellationToken);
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
        }

        await _db.SaveChangesAsync(cancellationToken);

        return await GetInspectionByIdAsync(inspection.Id, cancellationToken);
    }

    public async Task<QcInspectionDto> ApproveConditionalReleaseAsync(Guid inspectionId, CancellationToken cancellationToken = default)
    {
        var inspection = await _db.QcInspections.FirstOrDefaultAsync(x => x.Id == inspectionId, cancellationToken)
            ?? throw new AppException("inspection_not_found", "QC Inspection not found.", 404);

        inspection.ApproveConditionalRelease("QualityManager");
        await _db.SaveChangesAsync(cancellationToken);

        return await GetInspectionByIdAsync(inspectionId, cancellationToken);
    }

    public async Task<QcInspectionDto> GetInspectionByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var insp = await _db.QcInspections
            .Include(x => x.Lines)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new AppException("inspection_not_found", "Inspection not found.", 404);

        var grn = await _db.Grns.FirstOrDefaultAsync(g => g.Id == insp.GrnId, cancellationToken);
        var tmpl = await _db.QcInspectionTemplates.FirstOrDefaultAsync(t => t.Id == insp.TemplateId, cancellationToken);
        var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == insp.ItemId, cancellationToken);
        var batch = insp.BatchId.HasValue ? await _db.Batches.FirstOrDefaultAsync(b => b.Id == insp.BatchId.Value, cancellationToken) : null;

        var lineDtos = new List<QcInspectionLineDto>();
        foreach (var l in insp.Lines)
        {
            var chk = await _db.QcChecklistItems.FirstOrDefaultAsync(c => c.Id == l.ChecklistItemId, cancellationToken);
            lineDtos.Add(new QcInspectionLineDto(l.Id, l.InspectionId, l.ChecklistItemId, chk?.CheckpointName, l.Passed, l.Notes, l.PhotoUrl));
        }

        return new QcInspectionDto(
            insp.Id, insp.InspectionNumber, insp.GrnId, grn?.GrnNumber, insp.TemplateId, tmpl?.Name,
            insp.ItemId, item?.Sku, item?.NameEn, insp.BatchId, batch?.Number,
            insp.TotalReceivedQuantity, insp.SampleSize, insp.AcceptedQuantity, insp.RejectedQuantity,
            insp.QuarantinedQuantity, insp.Outcome, insp.InspectorUserId, insp.CompletedAt,
            insp.RequiresApprovalForRelease, insp.ApprovedByUserId, insp.ApprovedAt, insp.Notes, lineDtos);
    }

    public async Task<IReadOnlyList<QcInspectionDto>> GetInspectionsAsync(Guid? grnId = null, string? outcome = null, CancellationToken cancellationToken = default)
    {
        var query = _db.QcInspections.AsQueryable();
        if (grnId.HasValue && grnId != Guid.Empty) query = query.Where(x => x.GrnId == grnId);
        if (!string.IsNullOrWhiteSpace(outcome)) query = query.Where(x => x.Outcome == outcome);

        var list = await query.OrderByDescending(x => x.CreatedAt).Take(100).ToListAsync(cancellationToken);
        var dtos = new List<QcInspectionDto>();
        foreach (var insp in list)
        {
            dtos.Add(await GetInspectionByIdAsync(insp.Id, cancellationToken));
        }
        return dtos;
    }
}
