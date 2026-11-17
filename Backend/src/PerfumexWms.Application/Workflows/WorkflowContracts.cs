namespace PerfumexWms.Application.Workflows;

public record CreateWorkflowDefinitionDto(
    string Name,
    string Code,
    string Description,
    string EntityType
);

public record AddWorkflowStateDto(
    Guid WorkflowVersionId,
    string Name,
    string Code,
    bool IsInitial,
    bool IsTerminal
);

public record AddWorkflowTransitionDto(
    Guid WorkflowVersionId,
    Guid FromStateId,
    Guid ToStateId,
    string ActionName,
    string RequiredRole,
    string? ConditionExpression
);
