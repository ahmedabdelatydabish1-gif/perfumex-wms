using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Workflows;

public class WorkflowDefinition : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public ICollection<WorkflowVersion> Versions { get; set; } = new List<WorkflowVersion>();
}

public class WorkflowVersion : BaseEntity
{
    public Guid WorkflowDefinitionId { get; set; }
    public int VersionNumber { get; set; } = 1;
    public bool IsPublished { get; set; }
    public ICollection<WorkflowState> States { get; set; } = new List<WorkflowState>();
    public ICollection<WorkflowTransition> Transitions { get; set; } = new List<WorkflowTransition>();
}

public class WorkflowState : BaseEntity
{
    public Guid WorkflowVersionId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public bool IsInitial { get; set; }
    public bool IsTerminal { get; set; }
}

public class WorkflowTransition : BaseEntity
{
    public Guid WorkflowVersionId { get; set; }
    public Guid FromStateId { get; set; }
    public Guid ToStateId { get; set; }
    public string ActionName { get; set; } = string.Empty;
    public string RequiredRole { get; set; } = string.Empty;
    public string? ConditionExpression { get; set; }
}

public class WorkflowInstance : BaseEntity
{
    public Guid WorkflowDefinitionId { get; set; }
    public Guid CurrentStateId { get; set; }
    public Guid EntityId { get; set; }
    public string EntityType { get; set; } = string.Empty;
    public string Status { get; set; } = "Running"; // Running, Completed, Cancelled
}

public class WorkflowApproval : BaseEntity
{
    public Guid WorkflowInstanceId { get; set; }
    public string StepName { get; set; } = string.Empty;
    public Guid ApproverUserId { get; set; }
    public string Status { get; set; } = "Pending";
}
