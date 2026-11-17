using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/expiry"), Authorize(Policy = "FullSession")]
public sealed class ExpiryAgingController(IExpiryAndAgingService expiryService) : ControllerBase
{
    // P7-26 Expiry & Aging Dashboard API
    [HttpGet("dashboard"), HasPermission("Inventory.View")]
    public async Task<ActionResult<ExpiryDashboardDto>> GetDashboard([FromQuery] Guid? warehouseId, CancellationToken ct) =>
        Ok(await expiryService.GetExpiryDashboardAsync(warehouseId, ct));

    // P7-27 FEFO recommendations
    [HttpGet("fefo"), HasPermission("Inventory.View")]
    public async Task<ActionResult<IReadOnlyList<FefoRecommendationDto>>> GetFefoRecommendations(
        [FromQuery] Guid itemId,
        [FromQuery] decimal requiredQuantity,
        [FromQuery] Guid? warehouseId,
        CancellationToken ct) =>
        Ok(await expiryService.GetFefoRecommendationsAsync(itemId, requiredQuantity, warehouseId, ct));

    // P7-28 Daily expiry check trigger
    [HttpPost("run-daily-check"), HasPermission("Inventory.Admin")]
    public async Task<IActionResult> RunDailyCheck(CancellationToken ct)
    {
        var count = await expiryService.ExecuteDailyExpiryCheckAsync(ct);
        return Ok(new { expiredBatchesProcessed = count });
    }
}
