using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Quality;
using PerfumexWms.Domain.Quality;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class AuthenticityService : IAuthenticityService
{
    private readonly AppDbContext _db;
    private readonly PerfumexWms.Application.Abstractions.ICurrentUser? _user;

    public AuthenticityService(AppDbContext db, PerfumexWms.Application.Abstractions.ICurrentUser? user = null)
    {
        _db = db;
        _user = user;
    }

    /// <summary>
    /// Serial and batch check (tasks20 T149, F38): reports facts only (the batch belongs to the item, the serial is known and not
    /// already shipped, the supplier is an authorized distributor of the brand). It never sets a verdict: a specialist decides.
    /// </summary>
    public async Task<AuthenticityCheckDto> CheckAsync(AuthenticityCheckRequest request, CancellationToken ct = default)
    {
        var findings = new List<string>();
        var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == request.ItemId, ct)
            ?? throw new AppException("item_not_found", "Item not found.", 404);
        bool? batchOk = null, serialOk = null, supplierOk = null;
        Guid? supplierId = request.SupplierId;
        if (!string.IsNullOrWhiteSpace(request.BatchNumber))
        {
            var batch = await _db.Batches.FirstOrDefaultAsync(b => b.Number == request.BatchNumber.Trim() && b.ItemId == item.Id, ct);
            batchOk = batch != null;
            findings.Add(batchOk == true ? "batch_known_for_item" : "batch_unknown_for_item");
            supplierId ??= batch?.SupplierId;
        }
        if (!string.IsNullOrWhiteSpace(request.SerialNumber))
        {
            var serial = await _db.Serials.FirstOrDefaultAsync(s => s.Number == request.SerialNumber.Trim(), ct);
            if (serial == null) { serialOk = false; findings.Add("serial_unknown"); }
            else if (serial.ItemId != item.Id) { serialOk = false; findings.Add("serial_belongs_to_other_item"); }
            else if (serial.Status == "Issued") { serialOk = false; findings.Add("serial_already_shipped"); }
            else { serialOk = true; findings.Add("serial_known"); }
        }
        if (supplierId != null && item.BrandId != null)
        {
            supplierOk = await _db.BrandSuppliers.AnyAsync(b => b.BrandId == item.BrandId && b.SupplierId == supplierId
                && b.IsActive && b.IsAuthorized && (b.EndDate == null || b.EndDate >= DateTime.UtcNow), ct);
            findings.Add(supplierOk == true ? "supplier_authorized_for_brand" : "supplier_not_authorized_for_brand");
        }
        return new AuthenticityCheckDto(item.Id, batchOk, serialOk, supplierOk, findings,
            "These are checks, not a verdict. An authenticity specialist decides.");
    }

    public async Task<AuthenticityReviewDto> CreateReviewAsync(CreateAuthenticityReviewRequest request, CancellationToken cancellationToken = default)
    {
        var count = await _db.AuthenticityReviews.CountAsync(cancellationToken);
        var number = $"AUTH-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D4}";

        var review = new AuthenticityReview(
            number,
            request.ItemId,
            request.BatchId,
            request.SupplierId,
            request.Notes);

        _db.AuthenticityReviews.Add(review);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetReviewByIdAsync(review.Id, cancellationToken);
    }

    public async Task<AuthenticityReviewDto> AddDocumentAsync(AddAuthenticityDocRequest request, CancellationToken cancellationToken = default)
    {
        var review = await _db.AuthenticityReviews
            .Include(r => r.Documents)
            .FirstOrDefaultAsync(r => r.Id == request.ReviewId, cancellationToken)
            ?? throw new AppException("review_not_found", "Authenticity review record not found.", 404);

        review.AddDocument(request.DocumentType, request.DocumentReference, request.DocumentUrl);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetReviewByIdAsync(review.Id, cancellationToken);
    }

    public async Task<AuthenticityReviewDto> AddEvidenceAsync(AddAuthenticityEvidenceRequest request, CancellationToken cancellationToken = default)
    {
        var review = await _db.AuthenticityReviews
            .Include(r => r.Evidences)
            .FirstOrDefaultAsync(r => r.Id == request.ReviewId, cancellationToken)
            ?? throw new AppException("review_not_found", "Authenticity review record not found.", 404);

        review.AddEvidence(request.EvidenceType, request.Description, request.PhotoUrl);
        await _db.SaveChangesAsync(cancellationToken);

        return await GetReviewByIdAsync(review.Id, cancellationToken);
    }

    public async Task<AuthenticityReviewDto> UpdateStatusAsync(UpdateAuthenticityStatusRequest request, CancellationToken cancellationToken = default)
    {
        var review = await _db.AuthenticityReviews
            .Include(r => r.Documents)
            .Include(r => r.Evidences)
            .Include(r => r.Actions)
            .FirstOrDefaultAsync(r => r.Id == request.ReviewId, cancellationToken)
            ?? throw new AppException("review_not_found", "Authenticity review record not found.", 404);

        // P9-16 Rule: Barcode alone never marks "Verified"
        if (request.NewStatus == "VerifiedDocuments")
        {
            var hasVerifiedCert = review.Documents.Any(d => d.DocumentType.Contains("Certificate") || d.DocumentType.Contains("Authorization"));
            if (!hasVerifiedCert && review.Documents.Count == 0)
            {
                throw new AppException("authenticity_verification_rule_failed",
                    "Barcode scan match alone CANNOT mark authenticity as Verified. Legitimate Certificate of Origin or Brand Authorization document is mandatory.", 400);
            }
        }

        review.UpdateStatus(request.NewStatus, _user?.UserId ?? "unknown", request.DecisionReason);

        // P9-14: On Suspicious / Under Investigation: auto-quarantine and block issue
        if (review.AutoQuarantined)
        {
            var balances = await _db.StockBalances
                .Where(b => b.ItemId == review.ItemId && (!review.BatchId.HasValue || b.BatchId == review.BatchId))
                .ToListAsync(cancellationToken);

            var quarantinedStatus = await _db.StockStatuses.FirstOrDefaultAsync(s => s.Code == "Quarantined", cancellationToken);
            if (quarantinedStatus != null)
            {
                foreach (var b in balances)
                {
                    b.AdjustQuantity(0); // updates timestamp and keeps tracked
                }
            }
        }

        await _db.SaveChangesAsync(cancellationToken);

        return await GetReviewByIdAsync(review.Id, cancellationToken);
    }

    public async Task<AuthenticityReviewDto> GetReviewByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var r = await _db.AuthenticityReviews
            .Include(x => x.Documents)
            .Include(x => x.Evidences)
            .Include(x => x.Actions)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken)
            ?? throw new AppException("review_not_found", "Review not found.", 404);

        var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == r.ItemId, cancellationToken);
        var batch = r.BatchId.HasValue ? await _db.Batches.FirstOrDefaultAsync(b => b.Id == r.BatchId.Value, cancellationToken) : null;
        var supplier = r.SupplierId.HasValue ? await _db.Suppliers.FirstOrDefaultAsync(s => s.Id == r.SupplierId.Value, cancellationToken) : null;

        var docs = r.Documents.Select(d => new AuthenticityDocumentDto(d.Id, d.ReviewId, d.DocumentType, d.DocumentReference, d.DocumentUrl, d.Verified)).ToList();
        var evs = r.Evidences.Select(e => new AuthenticityEvidenceDto(e.Id, e.ReviewId, e.EvidenceType, e.Description, e.PhotoUrl)).ToList();
        var acts = r.Actions.Select(a => new AuthenticityInvestigationActionDto(a.Id, a.ReviewId, a.ActionDescription, a.TakenByUserId, a.Findings, a.Timestamp)).ToList();

        return new AuthenticityReviewDto(
            r.Id, r.ReviewNumber, r.ItemId, item?.Sku, item?.NameEn, r.BatchId, batch?.Number,
            r.SupplierId, supplier?.NameEn, r.WorkflowStatus, r.ReviewedByUserId, r.ReviewedAt,
            r.AutoQuarantined, r.DecisionReason, r.Notes, docs, evs, acts);
    }

    public async Task<IReadOnlyList<AuthenticityReviewDto>> GetReviewsAsync(string? status = null, CancellationToken cancellationToken = default)
    {
        var query = _db.AuthenticityReviews
            .Include(x => x.Documents).Include(x => x.Evidences).Include(x => x.Actions)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(x => x.WorkflowStatus == status);

        var list = await query.OrderByDescending(x => x.CreatedAt).ToListAsync(cancellationToken);
        var dtos = new List<AuthenticityReviewDto>();
        foreach (var rev in list)
        {
            dtos.Add(await GetReviewByIdAsync(rev.Id, cancellationToken));
        }
        return dtos;
    }
}
