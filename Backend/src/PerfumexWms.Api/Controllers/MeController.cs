using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Defaults;

namespace PerfumexWms.Api.Controllers;

/// <summary>The caller's own defaults: GET /api/v1/me/defaults.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/me")]
public sealed class MeController(IMyDefaultsService defaults) : ControllerBase
{
    [HttpGet("defaults")]
    public async Task<ActionResult<MyDefaultsResponse>> GetDefaults(CancellationToken cancellationToken)
    {
        return Ok(await defaults.GetAsync(cancellationToken));
    }
}
