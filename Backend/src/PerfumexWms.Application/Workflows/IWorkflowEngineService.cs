using PerfumexWms.Domain.Workflows;

namespace PerfumexWms.Application.Workflows;

public interface IWorkflowEngineService
{
    Task<WorkflowDefinition> CreateDefinitionAsync(CreateWorkflowDefinitionDto dto, CancellationToken ct = default);
    Task<WorkflowInstance> StartWorkflowInstanceAsync(Guid definitionId, Guid entityId, string entityType, CancellationToken ct = default);
    Task<WorkflowInstance> TriggerTransitionAsync(Guid instanceId, string actionName, Guid userId, CancellationToken ct = default);
}
