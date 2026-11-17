using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Tasks;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/warehouse-exceptions"), Authorize(Policy = "FullSession")]
public sealed class WarehouseExceptionsController(IExceptionService exceptionService) : ControllerBase
{
    [HttpPost, HasPermission("Exceptions.Report")]
    public async Task<ActionResult<WarehouseExceptionDto>> Report([FromBody] CreateExceptionRequest request, CancellationToken ct)
    {
        var result = await exceptionService.ReportExceptionAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/assign"), HasPermission("Exceptions.Manage")]
    public async Task<ActionResult<WarehouseExceptionDto>> Assign(Guid id, [FromQuery] Guid userId, CancellationToken ct)
    {
        var result = await exceptionService.AssignExceptionAsync(id, userId, ct);
        return Ok(result);
    }

    [HttpPost("resolve"), HasPermission("Exceptions.Resolve")]
    public async Task<ActionResult<WarehouseExceptionDto>> Resolve([FromBody] ResolveExceptionRequest request, CancellationToken ct)
    {
        var result = await exceptionService.ResolveExceptionAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/close"), HasPermission("Exceptions.Close")]
    public async Task<ActionResult<WarehouseExceptionDto>> Close(Guid id, CancellationToken ct)
    {
        var result = await exceptionService.CloseExceptionAsync(id, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Exceptions.View")]
    public async Task<ActionResult<IReadOnlyList<WarehouseExceptionDto>>> GetAll([FromQuery] Guid warehouseId, [FromQuery] string? status, CancellationToken ct)
    {
        var result = await exceptionService.GetExceptionsAsync(warehouseId, status, ct);
        return Ok(result);
    }
}
