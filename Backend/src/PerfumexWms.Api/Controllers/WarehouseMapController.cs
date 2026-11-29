using PerfumexWms.Infrastructure.Identity;
using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Warehouses;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Warehouse.View")]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/warehouse-map")]
[Authorize(Policy = "FullSession")]
public sealed class WarehouseMapController(IWarehouseMapService map) : ControllerBase
{
    [HttpGet("{warehouseId:guid}/heatmap")]
    public async Task<ActionResult<List<ZoneMapDto>>> GetWarehouseMap(Guid warehouseId, CancellationToken ct) =>
        Ok(await map.GetHeatmapAsync(warehouseId, ct));
}
