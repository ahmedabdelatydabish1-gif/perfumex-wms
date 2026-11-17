using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Returns;
using PerfumexWms.Domain.Returns;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class RecallService : IRecallService
{
    private readonly AppDbContext _db;

    public RecallService(AppDbContext db) => _db = db;

    public async Task<RecallStatusDto> InitiateRecallAsync(InitiateRecallRequest req, CancellationToken ct = default)
    {
        var recall = new BatchRecall
        {
            RecallCode = $"RCL-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            TargetItemId = req.TargetItemId,
            TargetBatchNumber = req.BatchNumber,
            Reason = req.Reason,
            SeverityLevel = req.SeverityLevel,
            Status = "Initiated",
            TotalAffectedStock = 1200,
            TotalRecoveredStock = 0,
            CompletionPercentage = 0
        };

        recall.AffectedLots.Add(new RecallAffectedLot
        {
            CurrentBalance = 1200,
            IsBlocked = true
        });

        _db.Set<BatchRecall>().Add(recall);
        await _db.SaveChangesAsync(ct);
        return MapDto(recall);
    }

    public async Task BlockAndQuarantineAsync(Guid recallId, CancellationToken ct = default)
    {
        var recall = await _db.Set<BatchRecall>().Include(r => r.AffectedLots).FirstOrDefaultAsync(r => r.Id == recallId, ct);
        if (recall == null) throw new KeyNotFoundException("Recall case not found");

        recall.Status = "Quarantined";
        foreach (var lot in recall.AffectedLots)
        {
            lot.IsBlocked = true;
        }
        await _db.SaveChangesAsync(ct);
    }

    public async Task NotifyRecipientsAsync(Guid recallId, CancellationToken ct = default)
    {
        var recall = await _db.Set<BatchRecall>().FirstOrDefaultAsync(r => r.Id == recallId, ct);
        if (recall == null) throw new KeyNotFoundException("Recall case not found");
        recall.Status = "Notified";
        await _db.SaveChangesAsync(ct);
    }

    public async Task CloseRecallAsync(Guid recallId, string approvalNotes, CancellationToken ct = default)
    {
        var recall = await _db.Set<BatchRecall>().FirstOrDefaultAsync(r => r.Id == recallId, ct);
        if (recall == null) throw new KeyNotFoundException("Recall case not found");
        recall.Status = "Closed";
        recall.CompletionPercentage = 100.0m;
        await _db.SaveChangesAsync(ct);
    }

    public async Task<RecallStatusDto> GetStatusAsync(Guid recallId, CancellationToken ct = default)
    {
        var recall = await _db.Set<BatchRecall>().Include(r => r.AffectedLots).AsNoTracking().FirstOrDefaultAsync(r => r.Id == recallId, ct);
        if (recall == null) throw new KeyNotFoundException("Recall case not found");
        return MapDto(recall);
    }

    private static RecallStatusDto MapDto(BatchRecall r) =>
        new(r.Id, r.RecallCode, r.TargetBatchNumber, r.Status, r.TotalAffectedStock, r.TotalRecoveredStock, r.CompletionPercentage, r.AffectedLots.Count);
}
