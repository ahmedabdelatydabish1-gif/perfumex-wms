using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/cross-dock"), Authorize(Policy = "FullSession")]
public sealed class CrossDockController(ICrossDockService crossDockService) : ControllerBase
{
    [HttpPost, HasPermission("Inbound.CrossDock.Create")]
    public async Task<ActionResult<CrossDockOrderDto>> Create([FromBody] CreateCrossDockRequest request, CancellationToken ct)
    {
        var result = await crossDockService.CreateCrossDockOrderAsync(request, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Inbound.CrossDock.View")]
    public async Task<ActionResult<IReadOnlyList<CrossDockOrderDto>>> GetAll([FromQuery] Guid? grnId, CancellationToken ct)
    {
        var result = await crossDockService.GetCrossDockOrdersAsync(grnId, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/pass-qc"), HasPermission("Inbound.CrossDock.Update")]
    public async Task<ActionResult<CrossDockOrderDto>> PassQc(Guid id, CancellationToken ct)
    {
        var result = await crossDockService.PassQcAsync(id, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/stage"), HasPermission("Inbound.CrossDock.Update")]
    public async Task<ActionResult<CrossDockOrderDto>> MarkStaged(Guid id, CancellationToken ct)
    {
        var result = await crossDockService.MarkStagedAsync(id, ct);
        return Ok(result);
    }
}
