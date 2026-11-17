using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/dispatch"), Authorize(Policy = "FullSession")]
public sealed class DispatchController(IShipmentDispatchService dispatchService) : ControllerBase
{
    [HttpPost, HasPermission("Dispatch.Create")]
    public async Task<ActionResult<DispatchDto>> DispatchShipment([FromBody] CreateDispatchRequest request, CancellationToken ct)
    {
        var result = await dispatchService.DispatchShipmentAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("loading-sessions"), HasPermission("Dispatch.Create")]
    public async Task<ActionResult<LoadingSessionDto>> StartLoading([FromBody] CreateLoadingSessionRequest request, CancellationToken ct)
    {
        var result = await dispatchService.StartLoadingSessionAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("loading-sessions/scan"), HasPermission("Dispatch.Edit")]
    public async Task<ActionResult<LoadingSessionDto>> ScanLoadingPackage([FromBody] ScanLoadingPackageRequest request, CancellationToken ct)
    {
        var result = await dispatchService.ScanLoadingPackageAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("loading-sessions/{id}/close"), HasPermission("Dispatch.Edit")]
    public async Task<ActionResult<LoadingSessionDto>> CloseLoading(Guid id, CancellationToken ct)
    {
        var result = await dispatchService.CloseLoadingSessionAsync(id, ct);
        return Ok(result);
    }

    [HttpPost("deliveries/confirm"), HasPermission("Dispatch.Edit")]
    public async Task<ActionResult<DeliveryConfirmationDto>> ConfirmDelivery([FromBody] RecordDeliveryConfirmationRequest request, CancellationToken ct)
    {
        var result = await dispatchService.RecordDeliveryConfirmationAsync(request, ct);
        return Ok(result);
    }
}
