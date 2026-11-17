using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Platform;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/settings")]
public class SettingsController : ControllerBase
{
    private readonly IConfigurationManagementService _service;

    public SettingsController(IConfigurationManagementService service) => _service = service;

    [HttpGet("hierarchy")]
    public async Task<IActionResult> GetHierarchy([FromQuery] string key, [FromQuery] Guid? companyId, [FromQuery] Guid? warehouseId, CancellationToken ct) =>
        Ok(await _service.GetSettingsHierarchyAsync(key, companyId, warehouseId, ct));

    [HttpGet("effective")]
    public async Task<IActionResult> GetEffective([FromQuery] string key, [FromQuery] Guid? companyId, [FromQuery] Guid? warehouseId, CancellationToken ct) =>
        Ok(await _service.GetEffectiveValueAsync(key, companyId, warehouseId, ct));

    [HttpPost]
    public async Task<IActionResult> Save([FromBody] UpdateSettingRequest request, CancellationToken ct)
    {
        await _service.SaveSettingAsync(request, ct);
        return Ok(new { success = true });
    }
}
