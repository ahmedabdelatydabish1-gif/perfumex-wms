using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Application.Platform;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Authorize(Policy = "FullSession")]
[Route("api/v1/platform")]
public class PlatformController : ControllerBase
{
    private readonly ISystemHealthService _health;

    public PlatformController(ISystemHealthService health) => _health = health;

    [HttpGet("health"), HasPermission("Platform.View")]
    public async Task<IActionResult> GetHealth(CancellationToken ct) =>
        Ok(await _health.CheckHealthAsync(ct));

    [HttpGet("backups"), HasPermission("Platform.View")]
    public async Task<IActionResult> GetBackups(CancellationToken ct) =>
        Ok(await _health.GetBackupOverviewAsync(ct));
}
