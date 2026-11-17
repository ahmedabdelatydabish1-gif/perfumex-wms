using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/kitting"), Authorize(Policy = "FullSession")]
public sealed class KittingController(IPackingKittingService kittingService) : ControllerBase
{
    [HttpGet("templates"), HasPermission("Kitting.View")]
    public async Task<ActionResult<IReadOnlyCollection<KittingTemplateDto>>> GetTemplates(CancellationToken ct)
    {
        var result = await kittingService.GetKittingTemplatesAsync(ct);
        return Ok(result);
    }

    [HttpPost("execute"), HasPermission("Kitting.Create")]
    public async Task<ActionResult<KittingSessionDto>> ExecuteSession([FromBody] ExecuteKittingSessionRequest request, CancellationToken ct)
    {
        var result = await kittingService.ExecuteKittingAsync(request, ct);
        return Ok(result);
    }
}
