using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Tasks;
using PerfumexWms.Domain.Tasks;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/tasks"), Authorize(Policy = "FullSession")]
public sealed class WarehouseTasksController(ITaskEngine taskEngine) : ControllerBase
{
    [HttpPost, HasPermission("Tasks.Create")]
    public async Task<ActionResult<WarehouseTaskDto>> CreateTask([FromBody] CreateWarehouseTaskRequest request, CancellationToken ct)
    {
        var result = await taskEngine.CreateTaskAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("assign"), HasPermission("Tasks.Assign")]
    public async Task<ActionResult<WarehouseTaskDto>> Assign([FromBody] AssignTaskRequest request, CancellationToken ct)
    {
        var result = await taskEngine.AssignTaskAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/accept"), HasPermission("Tasks.Execute")]
    public async Task<ActionResult<WarehouseTaskDto>> Accept(Guid id, CancellationToken ct)
    {
        var result = await taskEngine.AcceptTaskAsync(id, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/start"), HasPermission("Tasks.Execute")]
    public async Task<ActionResult<WarehouseTaskDto>> Start(Guid id, CancellationToken ct)
    {
        var result = await taskEngine.StartTaskAsync(id, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/pause"), HasPermission("Tasks.Execute")]
    public async Task<ActionResult<WarehouseTaskDto>> Pause(Guid id, [FromQuery] string? reason, CancellationToken ct)
    {
        var result = await taskEngine.PauseTaskAsync(id, reason, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/complete"), HasPermission("Tasks.Execute")]
    public async Task<ActionResult<WarehouseTaskDto>> Complete(Guid id, CancellationToken ct)
    {
        var result = await taskEngine.CompleteTaskAsync(id, ct);
        return Ok(result);
    }

    [HttpPost("fail"), HasPermission("Tasks.Execute")]
    public async Task<ActionResult<WarehouseTaskDto>> Fail([FromBody] FailTaskRequest request, CancellationToken ct)
    {
        var result = await taskEngine.FailTaskAsync(request, ct);
        return Ok(result);
    }

    [HttpGet("my-tasks"), HasPermission("Tasks.Execute")]
    public async Task<ActionResult<IReadOnlyList<WarehouseTaskDto>>> GetMyTasks([FromQuery] Guid userId, CancellationToken ct)
    {
        var result = await taskEngine.GetMyTasksAsync(userId, ct);
        return Ok(result);
    }

    [HttpGet("supervisor-queue"), HasPermission("Tasks.Manage")]
    public async Task<ActionResult<IReadOnlyList<WarehouseTaskDto>>> GetSupervisorQueue(
        [FromQuery] Guid warehouseId,
        [FromQuery] TaskType? type,
        [FromQuery] TaskPriority? priority,
        [FromQuery] string? status,
        CancellationToken ct)
    {
        var result = await taskEngine.GetSupervisorQueueAsync(warehouseId, type, priority, status, ct);
        return Ok(result);
    }
}
