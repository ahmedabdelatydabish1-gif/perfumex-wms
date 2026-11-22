using System.Data;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Platform;
using PerfumexWms.Domain.Platform;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class NumberingSequenceService(AppDbContext db) : INumberingSequenceService
{
    public async Task<IReadOnlyList<NumberingSequenceDto>> GetAllSequencesAsync(CancellationToken ct = default)
    {
        var list = await db.NumberingSequences.AsNoTracking().OrderBy(sequence => sequence.EntityName).ToListAsync(ct);
        var now = DateTime.UtcNow;
        return list.Select(sequence => new NumberingSequenceDto(
            sequence.Id,
            sequence.EntityName,
            sequence.Prefix,
            sequence.Suffix,
            sequence.CurrentValue,
            sequence.PaddingLength,
            sequence.YearPattern,
            sequence.ResetFrequency,
            sequence.LastResetDate,
            PreviewNext(sequence, now)
        )).ToList();
    }

    public async Task<string> GetNextNumberAsync(string entityName, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(entityName) || entityName.Trim().Length > 64)
            throw new ArgumentException("Entity name must contain between 1 and 64 characters.", nameof(entityName));

        var normalizedName = entityName.Trim();
        await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var sequence = await db.NumberingSequences.FirstOrDefaultAsync(
            candidate => candidate.EntityName == normalizedName, ct);

        if (sequence is null)
        {
            sequence = new NumberingSequence
            {
                EntityName = normalizedName,
                Prefix = normalizedName[..Math.Min(3, normalizedName.Length)].ToUpperInvariant() + "-",
                CurrentValue = 0,
                PaddingLength = 6,
                YearPattern = "YYYY",
                ResetFrequency = "Never"
            };
            db.NumberingSequences.Add(sequence);
        }

        var now = DateTime.UtcNow;
        if (ShouldReset(sequence, now))
        {
            sequence.CurrentValue = 0;
            sequence.LastResetDate = now;
        }
        else if (!sequence.LastResetDate.HasValue)
        {
            sequence.LastResetDate = now;
        }

        sequence.CurrentValue++;
        var next = FormatValue(sequence, sequence.CurrentValue, now);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return next;
    }

    private static string PreviewNext(NumberingSequence sequence, DateTime now)
    {
        var nextValue = ShouldReset(sequence, now) ? 1 : sequence.CurrentValue + 1;
        return FormatValue(sequence, nextValue, now);
    }

    private static bool ShouldReset(NumberingSequence sequence, DateTime now)
    {
        if (!sequence.LastResetDate.HasValue) return false;
        return (sequence.ResetFrequency ?? string.Empty).Trim().ToLowerInvariant() switch
        {
            "yearly" => sequence.LastResetDate.Value.Year != now.Year,
            "monthly" => sequence.LastResetDate.Value.Year != now.Year || sequence.LastResetDate.Value.Month != now.Month,
            _ => false
        };
    }

    private static string FormatValue(NumberingSequence sequence, long value, DateTime now)
    {
        var year = (sequence.YearPattern ?? "YYYY").Trim().ToUpperInvariant() switch
        {
            "YY" => now.ToString("yy", System.Globalization.CultureInfo.InvariantCulture),
            "NONE" => string.Empty,
            _ => now.ToString("yyyy", System.Globalization.CultureInfo.InvariantCulture)
        };
        var yearSegment = year.Length == 0 ? string.Empty : $"{year}-";
        var padding = Math.Clamp(sequence.PaddingLength, 1, 20);
        var number = value.ToString(System.Globalization.CultureInfo.InvariantCulture).PadLeft(padding, '0');
        return $"{sequence.Prefix}{yearSegment}{number}{sequence.Suffix}".Trim();
    }
}
