using PerfumexWms.Domain.Workflows;

namespace PerfumexWms.Application.Workflows;

public record CreateApprovalRequestDto(
    string EntityType,
    Guid EntityId,
    Guid RequesterUserId,
    ApprovalType ApprovalType,
    int RequiredLevels,
    int SlaHours
);

public record ProcessApprovalDto(
    Guid ApprovalRequestId,
    Guid ApproverUserId,
    ApprovalStatus Decision,
    string? Notes
);

public record ApprovalInboxItemDto(
    Guid RequestId,
    string RequestNumber,
    string EntityType,
    Guid EntityId,
    ApprovalStatus Status,
    DateTime DueDate,
    bool IsOverdue
);
