using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/receiving"), Authorize(Policy = "FullSession")]
public sealed class ReceivingController(IReceivingService receivingService) : ControllerBase
{
    [HttpPost("sessions"), HasPermission("Inbound.Receiving.Start")]
    public async Task<ActionResult<ReceivingSessionDto>> StartSession([FromBody] StartReceivingSessionRequest request, CancellationToken ct)
    {
        var result = await receivingService.StartSessionAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("scan-line"), HasPermission("Inbound.Receiving.Execute")]
    public async Task<ActionResult<GrnLineDto>> ScanLine([FromBody] ReceiveLineScanRequest request, CancellationToken ct)
    {
        var result = await receivingService.ReceiveLineByScanAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("grn/post"), HasPermission("Inbound.GRN.Post")]
    public async Task<ActionResult<GrnDto>> PostGrn([FromBody] PostGrnRequest request, CancellationToken ct)
    {
        var result = await receivingService.PostGrnAsync(request, ct);
        return Ok(result);
    }

    [HttpGet("grn/{id:guid}"), HasPermission("Inbound.GRN.View")]
    public async Task<ActionResult<GrnDto>> GetGrnById(Guid id, CancellationToken ct)
    {
        var result = await receivingService.GetGrnByIdAsync(id, ct);
        return Ok(result);
    }

    [HttpGet("grn"), HasPermission("Inbound.GRN.View")]
    public async Task<ActionResult<IReadOnlyList<GrnDto>>> GetGrns([FromQuery] Guid? warehouseId, CancellationToken ct)
    {
        var result = await receivingService.GetGrnsAsync(warehouseId, ct);
        return Ok(result);
    }

    [HttpPost("variances/{id:guid}/review"), HasPermission("Inbound.Variances.Approve")]
    public async Task<IActionResult> ReviewVariance(Guid id, [FromQuery] bool approve, [FromQuery] string? rejectionReason, CancellationToken ct)
    {
        await receivingService.ReviewVarianceAsync(id, approve, rejectionReason, ct);
        return NoContent();
    }
}
