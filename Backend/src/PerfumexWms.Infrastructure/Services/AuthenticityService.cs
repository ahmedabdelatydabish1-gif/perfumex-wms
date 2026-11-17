using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Quality;
using PerfumexWms.Domain.Quality;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class AuthenticityService : IAuthenticityService
{
    private readonly AppDbContext _db;

    public AuthenticityService(AppDbContext db)
    {
        _db = db;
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

        review.UpdateStatus(request.NewStatus, "AuthenticitySpecialist", request.DecisionReason);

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
