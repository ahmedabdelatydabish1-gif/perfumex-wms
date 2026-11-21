using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/supplier-returns"), Authorize(Policy = "FullSession")]
public sealed class SupplierReturnsController(ISupplierReturnService returnService) : ControllerBase
{
    [HttpPost, HasPermission("Inbound.Returns.Create")]
    public async Task<ActionResult<SupplierReturnDto>> RequestReturn([FromBody] CreateSupplierReturnRequest request, CancellationToken ct)
    {
        var result = await returnService.RequestReturnAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/approve"), HasPermission("Inbound.Returns.Approve")]
    public async Task<ActionResult<SupplierReturnDto>> Approve(Guid id, CancellationToken ct)
    {
        var result = await returnService.ApproveReturnAsync(id, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/lines/{lineId:guid}/pick"), HasPermission("Inbound.Returns.Pick")]
    public async Task<ActionResult<SupplierReturnDto>> PickLine(Guid id, Guid lineId, CancellationToken ct)
    {
        var result = await returnService.MarkLinePickedAsync(id, lineId, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/confirm-dispatch"), HasPermission("Inbound.Returns.Dispatch")]
    public async Task<ActionResult<SupplierReturnDto>> ConfirmDispatch(
        Guid id,
        [FromBody] ConfirmDispatchSupplierReturnRequest? request,
        CancellationToken ct)
    {
        var result = await returnService.ConfirmDispatchAsync(id, request, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Inbound.Returns.View")]
    public async Task<ActionResult<IReadOnlyList<SupplierReturnDto>>> GetAll([FromQuery] Guid? warehouseId, CancellationToken ct)
    {
        var result = await returnService.GetReturnsAsync(warehouseId, ct);
        return Ok(result);
    }
}
