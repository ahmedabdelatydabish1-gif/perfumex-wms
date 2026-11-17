using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Platform;
using PerfumexWms.Domain.Platform;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class NumberingSequenceService(AppDbContext db) : INumberingSequenceService
{
    public async Task<IReadOnlyList<NumberingSequenceDto>> GetAllSequencesAsync(CancellationToken ct = default)
    {
        var list = await db.NumberingSequences.AsNoTracking().ToListAsync(ct);
        return list.Select(n => new NumberingSequenceDto(
            n.Id,
            n.EntityName,
            n.Prefix,
            n.Suffix,
            n.CurrentValue,
            n.PaddingLength,
            $"{n.Prefix}{DateTime.UtcNow.Year}-{(n.CurrentValue + 1).ToString().PadLeft(n.PaddingLength, '0')}{n.Suffix}".Trim()
        )).ToList();
    }

    public async Task<string> GetNextNumberAsync(string entityName, CancellationToken ct = default)
    {
        var seq = await db.NumberingSequences.FirstOrDefaultAsync(s => s.EntityName == entityName, ct);
        if (seq == null)
        {
            seq = new NumberingSequence
            {
                EntityName = entityName,
                Prefix = entityName[..Math.Min(3, entityName.Length)].ToUpper() + "-",
                CurrentValue = 0,
                PaddingLength = 6
            };
            db.NumberingSequences.Add(seq);
        }

        var next = seq.FormatNext();
        await db.SaveChangesAsync(ct);
        return next;
    }
}
