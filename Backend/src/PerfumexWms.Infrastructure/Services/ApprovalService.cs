using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Workflows;
using PerfumexWms.Domain.Workflows;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class ApprovalService : IApprovalService
{
    private readonly AppDbContext _db;

    public ApprovalService(AppDbContext db) => _db = db;

    public async Task<ApprovalRequest> SubmitApprovalRequestAsync(CreateApprovalRequestDto dto, CancellationToken ct = default)
    {
        var request = new ApprovalRequest
        {
            RequestNumber = $"APR-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            EntityType = dto.EntityType,
            EntityId = dto.EntityId,
            RequesterUserId = dto.RequesterUserId,
            ApprovalType = dto.ApprovalType,
            RequiredLevels = dto.RequiredLevels,
            SlaHours = dto.SlaHours,
            DueDate = DateTime.UtcNow.AddHours(dto.SlaHours),
            Status = ApprovalStatus.Pending
        };

        _db.Set<ApprovalRequest>().Add(request);
        await _db.SaveChangesAsync(ct);
        return request;
    }

    public async Task<ApprovalAction> ProcessApprovalActionAsync(ProcessApprovalDto dto, CancellationToken ct = default)
    {
        var req = await _db.Set<ApprovalRequest>()
            .Include(r => r.Actions)
            .FirstOrDefaultAsync(r => r.Id == dto.ApprovalRequestId, ct)
            ?? throw new InvalidOperationException("Approval request not found.");

        var action = new ApprovalAction
        {
            ApprovalRequestId = req.Id,
            ApproverUserId = dto.ApproverUserId,
            Level = req.CurrentLevel,
            Decision = dto.Decision,
            Notes = dto.Notes,
            DecidedAt = DateTime.UtcNow
        };

        req.Actions.Add(action);

        if (dto.Decision == ApprovalStatus.Rejected)
        {
            req.Status = ApprovalStatus.Rejected;
        }
        else if (dto.Decision == ApprovalStatus.Approved)
        {
            if (req.CurrentLevel >= req.RequiredLevels)
                req.Status = ApprovalStatus.Approved;
            else
                req.CurrentLevel++;
        }

        await _db.SaveChangesAsync(ct);
        return action;
    }

    public async Task<List<ApprovalInboxItemDto>> GetApprovalInboxAsync(Guid approverUserId, CancellationToken ct = default)
    {
        var requests = await _db.Set<ApprovalRequest>()
            .Where(r => r.Status == ApprovalStatus.Pending)
            .ToListAsync(ct);

        return requests.Select(r => new ApprovalInboxItemDto(
            r.Id,
            r.RequestNumber,
            r.EntityType,
            r.EntityId,
            r.Status,
            r.DueDate,
            r.DueDate < DateTime.UtcNow
        )).ToList();
    }

    public async Task<bool> EvaluateApprovalRequirementAsync(string entityType, decimal amount, CancellationToken ct = default)
    {
        var rule = await _db.Set<ApprovalRule>().FirstOrDefaultAsync(r => r.EntityType == entityType, ct);
        if (rule == null) return false;
        return amount >= rule.MinimumAmount || rule.RequiresSupervisor;
    }
}
