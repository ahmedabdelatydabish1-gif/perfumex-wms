using PerfumexWms.Infrastructure.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Warehouses;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Persistence;
using PerfumexWms.Infrastructure.Warehouses;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Location.View")]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/restricted-locations")]
[Authorize(Policy = "FullSession")]
public sealed class RestrictedLocationsController(AppDbContext db, IRestrictedLocationService restrictedService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<RestrictedLocationDto>>> List(CancellationToken ct)
    {
        var list = await db.RestrictedLocations.AsNoTracking().Include(r => r.Location)
            .Select(r => new RestrictedLocationDto(
                r.Id,
                r.LocationId,
                r.Location != null ? r.Location.Code : "",
                r.SecurityLevel,
                (r.AllowedRoles ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList(),
                (r.AllowedUsers ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList(),
                r.ApprovalRequired,
                r.IsActive
            ))
            .ToListAsync(ct);
        return Ok(list);
    }

    [HasPermission("Location.Edit")]
    [HttpPost]
    public async Task<ActionResult<RestrictedLocationDto>> Create([FromBody] RestrictedLocationRequest req, CancellationToken ct)
    {
        var rolesStr = string.Join(",", req.AllowedRoles ?? new List<string>());
        var usersStr = string.Join(",", req.AllowedUsers ?? new List<string>());

        var entity = new RestrictedLocation(req.LocationId, req.SecurityLevel, rolesStr, usersStr, req.ApprovalRequired);
        db.RestrictedLocations.Add(entity);
        await db.SaveChangesAsync(ct);

        var loc = await db.Locations.FindAsync(new object[] { req.LocationId }, ct);
        return Ok(new RestrictedLocationDto(
            entity.Id, entity.LocationId, loc?.Code ?? "", entity.SecurityLevel,
            req.AllowedRoles, req.AllowedUsers, entity.ApprovalRequired, entity.IsActive
        ));
    }

    [HasPermission("Location.Edit")]
    [HttpPost("check-access")]
    public async Task<ActionResult<LocationAccessCheckResult>> CheckAccess([FromBody] CheckLocationAccessRequest req, CancellationToken ct)
    {
        var res = await restrictedService.ValidateAccessAsync(req, ct);
        return Ok(res);
    }

    [HttpGet("logs")]
    public async Task<ActionResult<object>> GetAccessLogs([FromQuery] Guid? locationId, CancellationToken ct)
    {
        var q = db.LocationAccessLogs.AsNoTracking().AsQueryable();
        if (locationId.HasValue) q = q.Where(l => l.LocationId == locationId.Value);

        var list = await q.OrderByDescending(l => l.OccurredAt).Take(50).ToListAsync(ct);
        return Ok(list);
    }
}
