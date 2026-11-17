using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class BatchCodeParser(AppDbContext db) : IBatchCodeParser
{
    // P7-21 Applying only reviewed rules; returns extracted dates for user confirmation (never auto-approved)
    public async Task<BatchParseResultDto> ParseBatchCodeAsync(Guid brandId, string batchCode, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(batchCode))
            throw new AppException("batch_code_required", "Batch code cannot be empty.", 400);

        var cleanedCode = batchCode.Trim();

        // Query only reviewed or approved rules for the given brand
        var rules = await db.BrandBatchCodeRules
            .AsNoTracking()
            .Where(r => r.BrandId == brandId && (r.ReviewStatus == "Reviewed" || r.ReviewStatus == "Approved"))
            .OrderByDescending(r => r.EffectiveDate)
            .ToListAsync(cancellationToken);

        if (rules.Count == 0)
        {
            return new BatchParseResultDto(
                false,
                cleanedCode,
                "N/A",
                null,
                null,
                null,
                "No reviewed brand batch rules found for this brand.",
                true);
        }

        foreach (var rule in rules)
        {
            try
            {
                var regex = new Regex(rule.Pattern, RegexOptions.IgnoreCase);
                var match = regex.Match(cleanedCode);
                if (match.Success)
                {
                    DateTime? mfgDate = null;
                    DateTime? expDate = null;

                    // Extract year/month if groups exist (e.g. YYYYMM or YYMM or captures)
                    if (match.Groups["year"].Success && match.Groups["month"].Success)
                    {
                        int year = int.Parse(match.Groups["year"].Value);
                        if (year < 100) year += 2000;
                        int month = int.Parse(match.Groups["month"].Value);
                        int day = match.Groups["day"].Success ? int.Parse(match.Groups["day"].Value) : 1;
                        mfgDate = new DateTime(year, month, day, 0, 0, 0, DateTimeKind.Utc);
                        expDate = mfgDate.Value.AddYears(3); // standard perfume 3-year shelf life
                    }
                    else if (match.Length >= 4 && char.IsDigit(cleanedCode[0]))
                    {
                        // Common cosmetic batch rule: e.g. '3B01' -> year 2023, Feb
                        int yDigit = cleanedCode[0] - '0';
                        int year = 2020 + yDigit;
                        mfgDate = new DateTime(year, 1, 1, 0, 0, 0, DateTimeKind.Utc);
                        expDate = mfgDate.Value.AddYears(3);
                    }

                    return new BatchParseResultDto(
                        true,
                        cleanedCode,
                        rule.Version,
                        mfgDate,
                        expDate,
                        rule.Pattern,
                        "Successfully extracted dates from batch code rule. User confirmation required.",
                        RequiresUserConfirmation: true);
                }
            }
            catch (Exception)
            {
                // Fall through to next rule if regex pattern is invalid
            }
        }

        return new BatchParseResultDto(
            false,
            cleanedCode,
            "Multiple",
            null,
            null,
            null,
            "Batch code did not match any active reviewed rule for this brand.",
            true);
    }
}
