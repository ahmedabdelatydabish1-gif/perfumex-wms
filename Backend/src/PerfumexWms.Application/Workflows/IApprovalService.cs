using PerfumexWms.Domain.Workflows;

namespace PerfumexWms.Application.Workflows;

public interface IApprovalService
{
    Task<ApprovalRequest> SubmitApprovalRequestAsync(CreateApprovalRequestDto dto, CancellationToken ct = default);
    Task<ApprovalAction> ProcessApprovalActionAsync(ProcessApprovalDto dto, CancellationToken ct = default);
    Task<List<ApprovalInboxItemDto>> GetApprovalInboxAsync(Guid approverUserId, CancellationToken ct = default);
    Task<bool> EvaluateApprovalRequirementAsync(string entityType, decimal amount, CancellationToken ct = default);
}
