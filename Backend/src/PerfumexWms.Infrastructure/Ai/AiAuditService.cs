using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Ai;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Ai;

/// <summary>
/// Lists AI-related records with preparedBy and confirmedBy (tasks20 T152). Cards: prepared by the agent (kind:name), confirmed by the
/// deciding user. Drafts from extraction: prepared by the extract step, confirmed by the user who saved them.
/// </summary>
public sealed class AiAuditService(AppDbContext db) : IAiAuditService
{
    public async Task<IReadOnlyList<AiAuditRecordDto>> ListAsync(DateTime fromUtc, DateTime toUtc, CancellationToken ct = default)
    {
        var cards = await db.AiCards.AsNoTracking().Where(c => c.CreatedAt >= fromUtc && c.CreatedAt < toUtc)
            .Select(c => new AiAuditRecordDto("AiCard", c.Id, c.TitleEn, c.PreparedByKind + ":" + c.PreparedByName,
                c.DecidedByUserId, c.DecisionOutcome ?? c.Status, c.CreatedAt, c.DecidedAt))
            .ToListAsync(ct);
        var asns = await db.Asns.AsNoTracking().Where(a => a.CreatedByAi && a.CreatedAt >= fromUtc && a.CreatedAt < toUtc)
            .Select(a => new AiAuditRecordDto("Asn", a.Id, a.AsnNumber, a.AiPreparedBy ?? "AiExtract", a.AiConfirmedBy ?? a.CreatedBy,
                a.Status, a.CreatedAt, a.CreatedAt))
            .ToListAsync(ct);
        var orders = await db.SalesOrders.AsNoTracking().Where(o => o.CreatedByAi && o.CreatedAt >= fromUtc && o.CreatedAt < toUtc)
            .Select(o => new AiAuditRecordDto("SalesOrder", o.Id, o.OrderNumber, o.AiPreparedBy ?? "AiExtract", o.AiConfirmedBy ?? o.CreatedBy,
                o.Status.ToString(), o.CreatedAt, o.CreatedAt))
            .ToListAsync(ct);
        return cards.Concat(asns).Concat(orders).OrderByDescending(r => r.CreatedAt).ToList();
    }
}
