using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/picking"), Authorize(Policy = "FullSession")]
public sealed class PickingController(IWavePickingService pickingService) : ControllerBase
{
    [HttpGet("tasks/{id}"), HasPermission("Picking.View")]
    public async Task<ActionResult<PickingTaskDto>> GetTaskById(Guid id, CancellationToken ct)
    {
        var result = await pickingService.GetPickingTaskByIdAsync(id, ct);
        return Ok(result);
    }

    [HttpGet("tasks"), HasPermission("Picking.View")]
    public async Task<ActionResult<IReadOnlyCollection<PickingTaskDto>>> GetTasks(
        [FromQuery] Guid warehouseId,
        [FromQuery] Guid? assignedUserId,
        [FromQuery] PickingTaskStatus? status,
        CancellationToken ct)
    {
        var result = await pickingService.GetPickingTasksAsync(warehouseId, assignedUserId, status, ct);
        return Ok(result);
    }

    [HttpPost("scan"), HasPermission("Picking.Edit")]
    public async Task<ActionResult<PickingLineDto>> ScanPick([FromBody] ScanPickRequest request, CancellationToken ct)
    {
        var result = await pickingService.RecordScanPickAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("short-pick"), HasPermission("Picking.Edit")]
    public async Task<ActionResult<ShortPickResultDto>> ShortPick([FromBody] ShortPickRequest request, CancellationToken ct)
    {
        var result = await pickingService.RecordShortPickAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("tasks/{id}/complete"), HasPermission("Picking.Edit")]
    public async Task<ActionResult<PickingTaskDto>> CompleteTask(Guid id, CancellationToken ct)
    {
        var result = await pickingService.CompletePickingTaskAsync(id, ct);
        return Ok(result);
    }
}
