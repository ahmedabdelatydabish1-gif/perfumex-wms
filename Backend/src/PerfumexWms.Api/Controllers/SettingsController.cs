using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Application.Platform;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Authorize(Policy = "FullSession")]
[Route("api/v1/settings")]
public class SettingsController : ControllerBase
{
    private readonly IConfigurationManagementService _service;

    public SettingsController(IConfigurationManagementService service) => _service = service;

    [HttpGet("hierarchy"), HasPermission("Settings.View")]
    public async Task<IActionResult> GetHierarchy([FromQuery] string key, [FromQuery] Guid? companyId, [FromQuery] Guid? warehouseId, CancellationToken ct) =>
        Ok(await _service.GetSettingsHierarchyAsync(key, companyId, warehouseId, ct));

    [HttpGet("effective"), HasPermission("Settings.View")]
    public async Task<IActionResult> GetEffective([FromQuery] string key, [FromQuery] Guid? companyId, [FromQuery] Guid? warehouseId, CancellationToken ct)
    {
        var value = await _service.GetEffectiveValueAsync(key, companyId, warehouseId, ct);
        return Content(value, "text/plain");
    }

    [HttpPost, HasPermission("Settings.Edit")]
    public async Task<IActionResult> Save([FromBody] UpdateSettingRequest request, CancellationToken ct)
    {
        try
        {
            await _service.SaveSettingAsync(request, ct);
            return Ok(new { success = true });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new { message = exception.Message });
        }
    }
}
