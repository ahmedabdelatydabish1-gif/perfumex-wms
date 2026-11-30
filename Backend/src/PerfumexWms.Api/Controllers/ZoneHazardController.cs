using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>Flammable quantity limit per zone (tasks20 T138, F17).</summary>
[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/zones")]
public sealed class ZoneHazardController(IHazardLimitService hazard, AppDbContext db) : ControllerBase
{
    /// <summary>The zone's flammable load now and after an incoming quantity: Ok, Warning (80% or more), Exceeded, or NoLimit.</summary>
    [HttpGet("{id:guid}/hazard-load"), HasPermission("Warehouse.View")]
    public async Task<ActionResult<HazardLoadDto>> Load(Guid id, [FromQuery] decimal incoming, CancellationToken ct) =>
        Ok(await hazard.CheckAsync(id, incoming, ct));

    public sealed record SetFlammableLimitRequest(decimal? MaxFlammableQuantity);

    /// <summary>Sets the limit from the store's civil defence licence (a person enters it). Null removes it.</summary>
    [HttpPut("{id:guid}/flammable-limit"), HasPermission("Warehouse.Edit")]
    public async Task<ActionResult<HazardLoadDto>> SetLimit(Guid id, SetFlammableLimitRequest r, CancellationToken ct)
    {
        if (r.MaxFlammableQuantity is < 0) return BadRequest(new { error = "The limit cannot be negative." });
        var zone = await db.Zones.FirstOrDefaultAsync(z => z.Id == id, ct);
        if (zone is null) return NotFound();
        zone.SetFlammableLimit(r.MaxFlammableQuantity);
        await db.SaveChangesAsync(ct);
        return Ok(await hazard.CheckAsync(id, 0, ct));
    }
}
