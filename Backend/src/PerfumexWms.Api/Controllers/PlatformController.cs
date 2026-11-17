using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Platform;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/platform")]
public class PlatformController : ControllerBase
{
    private readonly ISystemHealthService _health;

    public PlatformController(ISystemHealthService health) => _health = health;

    [HttpGet("health")]
    public async Task<IActionResult> GetHealth(CancellationToken ct) =>
        Ok(await _health.CheckHealthAsync(ct));
}
