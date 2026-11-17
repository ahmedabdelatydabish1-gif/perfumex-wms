using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Brand-specific batch code parsing and extraction rules (P7-20).
/// Defines regular expression patterns and position extraction rules for manufacturing and expiry dates.
/// Rules must be reviewed and approved before the Batch Code Parser will apply them.
/// </summary>
public sealed class BrandBatchCodeRule : BaseEntity
{
    private BrandBatchCodeRule() { }

    public BrandBatchCodeRule(
        Guid brandId,
        string pattern,
        string format,
        string? description = null,
        string? mfgExtractionRule = null,
        string? expiryExtractionRule = null,
        string version = "1.0",
        DateTime? effectiveDate = null,
        string reviewStatus = "Draft",
        string? reviewedBy = null,
        DateTime? reviewedAt = null,
        string? notes = null)
    {
        if (brandId == Guid.Empty) throw new ArgumentException("Brand is required.", nameof(brandId));
        if (string.IsNullOrWhiteSpace(pattern)) throw new ArgumentException("Pattern is required.", nameof(pattern));
        if (string.IsNullOrWhiteSpace(format)) throw new ArgumentException("Format description is required.", nameof(format));

        BrandId = brandId;
        Pattern = pattern.Trim();
        Format = format.Trim();
        Description = description?.Trim();
        MfgExtractionRule = mfgExtractionRule?.Trim();
        ExpiryExtractionRule = expiryExtractionRule?.Trim();
        Version = string.IsNullOrWhiteSpace(version) ? "1.0" : version.Trim();
        EffectiveDate = effectiveDate ?? DateTime.UtcNow;
        ReviewStatus = string.IsNullOrWhiteSpace(reviewStatus) ? "Draft" : reviewStatus.Trim();
        ReviewedBy = reviewedBy?.Trim();
        ReviewedAt = reviewedAt;
        Notes = notes?.Trim();
    }

    public Guid BrandId { get; private set; }
    public Brand Brand { get; private set; } = null!;

    public string Pattern { get; private set; } = string.Empty;
    public string Format { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public string? MfgExtractionRule { get; private set; }
    public string? ExpiryExtractionRule { get; private set; }
    public string Version { get; private set; } = "1.0";
    public DateTime EffectiveDate { get; private set; }
    public string ReviewStatus { get; private set; } = "Draft"; // Draft, Reviewed, Approved, Archived
    public string? ReviewedBy { get; private set; }
    public DateTime? ReviewedAt { get; private set; }
    public string? Notes { get; private set; }

    public bool IsReviewed => ReviewStatus == "Reviewed" || ReviewStatus == "Approved";

    public void Review(string reviewerUserId, bool approve = true, string? notes = null)
    {
        ReviewStatus = approve ? "Approved" : "Reviewed";
        ReviewedBy = reviewerUserId.Trim();
        ReviewedAt = DateTime.UtcNow;
        if (!string.IsNullOrWhiteSpace(notes))
        {
            Notes = string.IsNullOrWhiteSpace(Notes) ? notes.Trim() : $"{Notes} | {notes.Trim()}";
        }
    }

    public void Update(
        string pattern,
        string format,
        string? description,
        string? mfgExtractionRule,
        string? expiryExtractionRule,
        string version,
        DateTime? effectiveDate,
        string? notes)
    {
        Pattern = pattern.Trim();
        Format = format.Trim();
        Description = description?.Trim();
        MfgExtractionRule = mfgExtractionRule?.Trim();
        ExpiryExtractionRule = expiryExtractionRule?.Trim();
        Version = string.IsNullOrWhiteSpace(version) ? Version : version.Trim();
        if (effectiveDate.HasValue) EffectiveDate = effectiveDate.Value;
        Notes = notes?.Trim();
        ReviewStatus = "Draft"; // Re-editing returns rule to Draft
    }
}
