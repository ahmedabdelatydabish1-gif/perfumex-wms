using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/asns"), Authorize(Policy = "FullSession")]
public sealed class AsnsController(IAsnService asnService) : ControllerBase
{
    [HttpPost, HasPermission("Inbound.Create")]
    public async Task<ActionResult<AsnDto>> CreateAsn([FromBody] CreateAsnRequest request, CancellationToken ct)
    {
        var result = await asnService.CreateAsnAsync(request, ct);
        return CreatedAtAction(nameof(GetAsnById), new { id = result.Id }, result);
    }

    [HttpGet("{id:guid}"), HasPermission("Inbound.View")]
    public async Task<ActionResult<AsnDto>> GetAsnById(Guid id, CancellationToken ct)
    {
        var result = await asnService.GetAsnByIdAsync(id, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Inbound.View")]
    public async Task<ActionResult<IReadOnlyList<AsnDto>>> GetAsns([FromQuery] Guid? warehouseId, [FromQuery] string? status, CancellationToken ct)
    {
        var result = await asnService.GetAsnsAsync(warehouseId, status, ct);
        return Ok(result);
    }

    [HttpPatch("{id:guid}/status"), HasPermission("Inbound.Edit")]
    public async Task<ActionResult<AsnDto>> TransitionStatus(Guid id, [FromQuery] string status, CancellationToken ct)
    {
        var result = await asnService.TransitionStatusAsync(id, status, ct);
        return Ok(result);
    }
}
