using PerfumexWms.Infrastructure.Identity;
using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Warehouses;
using PerfumexWms.Infrastructure.Warehouses;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Location.View")]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/location-capacity")]
[Authorize(Policy = "FullSession")]
public sealed class LocationCapacityController(ICapacityService capacityService) : ControllerBase
{
    [HttpGet("status")]
    public async Task<ActionResult<List<LocationCapacityStatusDto>>> GetOccupancyStatus(
        [FromQuery] Guid? warehouseId,
        [FromQuery] Guid? zoneId,
        CancellationToken ct)
    {
        var res = await capacityService.GetOccupancyStatusAsync(warehouseId, zoneId, ct);
        return Ok(res);
    }
}
