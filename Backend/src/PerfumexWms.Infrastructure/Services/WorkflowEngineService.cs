using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Workflows;
using PerfumexWms.Domain.Workflows;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class WorkflowEngineService : IWorkflowEngineService
{
    private readonly AppDbContext _db;

    public WorkflowEngineService(AppDbContext db) => _db = db;

    public async Task<WorkflowDefinition> CreateDefinitionAsync(CreateWorkflowDefinitionDto dto, CancellationToken ct = default)
    {
        var def = new WorkflowDefinition
        {
            Name = dto.Name,
            Code = dto.Code,
            Description = dto.Description,
            EntityType = dto.EntityType,
            IsActive = true
        };

        var initialVersion = new WorkflowVersion
        {
            WorkflowDefinitionId = def.Id,
            VersionNumber = 1,
            IsPublished = true
        };
        def.Versions.Add(initialVersion);

        _db.Set<WorkflowDefinition>().Add(def);
        await _db.SaveChangesAsync(ct);
        return def;
    }

    public async Task<WorkflowInstance> StartWorkflowInstanceAsync(Guid definitionId, Guid entityId, string entityType, CancellationToken ct = default)
    {
        var def = await _db.Set<WorkflowDefinition>()
            .Include(d => d.Versions)
            .ThenInclude(v => v.States)
            .FirstOrDefaultAsync(d => d.Id == definitionId, ct)
            ?? throw new InvalidOperationException("Workflow definition not found.");

        var activeVersion = def.Versions.OrderByDescending(v => v.VersionNumber).FirstOrDefault()
            ?? throw new InvalidOperationException("No workflow version found.");

        var initialState = activeVersion.States.FirstOrDefault(s => s.IsInitial)
            ?? new WorkflowState { WorkflowVersionId = activeVersion.Id, Name = "Draft", Code = "DRAFT", IsInitial = true };

        var instance = new WorkflowInstance
        {
            WorkflowDefinitionId = def.Id,
            CurrentStateId = initialState.Id,
            EntityId = entityId,
            EntityType = entityType,
            Status = "Running"
        };

        _db.Set<WorkflowInstance>().Add(instance);
        await _db.SaveChangesAsync(ct);
        return instance;
    }

    public async Task<WorkflowInstance> TriggerTransitionAsync(Guid instanceId, string actionName, Guid userId, CancellationToken ct = default)
    {
        var instance = await _db.Set<WorkflowInstance>().FirstOrDefaultAsync(i => i.Id == instanceId, ct)
            ?? throw new InvalidOperationException("Workflow instance not found.");

        instance.Status = actionName == "Complete" ? "Completed" : "Running";
        await _db.SaveChangesAsync(ct);
        return instance;
    }
}
