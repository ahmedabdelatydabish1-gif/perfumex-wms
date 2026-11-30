using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Seeding;

namespace PerfumexWms.Api.Controllers;

/// <summary>
/// Guided demo reset (tasks20 T156, F75). Re-runs the idempotent demo seeders: missing demo records come back. It never deletes or
/// undoes what people did (a full wipe is not built on purpose). Off unless Demo:AllowReset is true.
/// </summary>
[ApiController, Authorize(Policy = "FullSession")]
[Route("api/v1/demo")]
public sealed class DemoController(DatabaseSeedRunner seeder, IConfiguration configuration) : ControllerBase
{
    [HttpGet("reset"), HasPermission("Settings.View")]
    public IActionResult ResetAvailable() => Ok(new { allowed = configuration.GetValue("Demo:AllowReset", false) });

    [HttpPost("reset"), HasPermission("Settings.Edit")]
    public async Task<IActionResult> Reset(CancellationToken ct)
    {
        if (!configuration.GetValue("Demo:AllowReset", false))
            return Problem(statusCode: 403, title: "Demo reset is switched off (Demo:AllowReset).", type: "https://perfumex.local/problems/demo_reset_off");
        await seeder.RunAsync(ct);
        return Ok(new { restored = true, note = "Missing demo records were restored; nothing was deleted or undone." });
    }
}
