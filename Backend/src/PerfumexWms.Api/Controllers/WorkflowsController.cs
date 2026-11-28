using PerfumexWms.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Workflows;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Workflow.View")]
[Route("api/v1/workflows")]
public class WorkflowsController : ControllerBase
{
    private readonly IWorkflowEngineService _service;

    public WorkflowsController(IWorkflowEngineService service) => _service = service;

    [HasPermission("Workflow.Edit")]
    [HttpPost("definitions")]
    public async Task<IActionResult> CreateDefinition([FromBody] CreateWorkflowDefinitionDto req, CancellationToken ct) =>
        Ok(await _service.CreateDefinitionAsync(req, ct));

    [HasPermission("Workflow.Edit")]
    [HttpPost("instances/{defId:guid}/start")]
    public async Task<IActionResult> StartInstance(Guid defId, [FromQuery] Guid entityId, [FromQuery] string entityType, CancellationToken ct) =>
        Ok(await _service.StartWorkflowInstanceAsync(defId, entityId, entityType, ct));

    [HasPermission("Workflow.Edit")]
    [HttpPost("instances/{instanceId:guid}/transition")]
    public async Task<IActionResult> Transition(Guid instanceId, [FromQuery] string action, [FromQuery] Guid userId, CancellationToken ct) =>
        Ok(await _service.TriggerTransitionAsync(instanceId, action, userId, ct));
}
