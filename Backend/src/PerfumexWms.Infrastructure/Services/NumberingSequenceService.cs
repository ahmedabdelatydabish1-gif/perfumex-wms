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
            sequence.PreviewNext(now)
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

        var next = sequence.FormatNext(DateTime.UtcNow);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return next;
    }
}
