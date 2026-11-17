using Asp.Versioning;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Application.QuickCreate;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

/// <summary>Quick-create for warehouses: duplicate pre-check GET /api/v1/warehouses/exists and POST /api/v1/warehouses/quick.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/warehouses")]
public sealed class WarehousesQuickCreateController(IQuickCreator<QuickCreateWarehouseRequest> creator) : ControllerBase
{
    [HttpGet("exists")]
    [HasPermission("Warehouse.View")]
    public async Task<ActionResult<DuplicateCheckResult>> Exists([FromQuery] string? code, [FromQuery] string? name, CancellationToken cancellationToken)
    {
        return Ok(await creator.CheckDuplicateAsync(code, name, cancellationToken));
    }

    [HttpPost("quick")]
    [HasPermission("Warehouse.Create")]
    public async Task<ActionResult<LookupItem>> Create([FromBody] QuickCreateWarehouseRequest request, CancellationToken cancellationToken)
    {
        var created = await creator.CreateAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }
}
