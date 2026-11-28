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
[Route("api/v{version:apiVersion}/storage-compatibility")]
[Authorize(Policy = "FullSession")]
public sealed class StorageCompatibilityController(AppDbContext db, IStorageCompatibilityEngine engine) : ControllerBase
{
    [HttpGet("rules")]
    public async Task<ActionResult<List<StorageCompatibilityRuleDto>>> GetRules(CancellationToken ct)
    {
        var list = await db.StorageCompatibilityRules.AsNoTracking()
            .Select(r => new StorageCompatibilityRuleDto(r.Id, r.CategoryId, r.StorageType, r.IsCompatible, r.HazardClass, r.Reason, r.IsActive))
            .ToListAsync(ct);
        return Ok(list);
    }

    [HasPermission("Location.Edit")]
    [HttpPost("rules")]
    public async Task<ActionResult<StorageCompatibilityRuleDto>> CreateRule([FromBody] StorageCompatibilityRuleRequest req, CancellationToken ct)
    {
        var rule = new StorageCompatibilityRule(req.CategoryId, req.StorageType, req.IsCompatible, req.HazardClass, req.Reason);
        db.StorageCompatibilityRules.Add(rule);
        await db.SaveChangesAsync(ct);
        return Ok(new StorageCompatibilityRuleDto(rule.Id, rule.CategoryId, rule.StorageType, rule.IsCompatible, rule.HazardClass, rule.Reason, rule.IsActive));
    }

    [HasPermission("Location.Edit")]
    [HttpPost("validate")]
    public async Task<ActionResult<StorageValidationResult>> Validate([FromBody] ValidateStorageRequest req, CancellationToken ct)
    {
        var result = await engine.ValidateStorageAsync(req, ct);
        return Ok(result);
    }

    [HttpGet("exceptions")]
    public async Task<ActionResult<object>> GetExceptions([FromQuery] Guid? locationId, CancellationToken ct)
    {
        var q = db.StorageCompatibilityExceptions.AsNoTracking().AsQueryable();
        if (locationId.HasValue) q = q.Where(e => e.LocationId == locationId.Value);

        var list = await q.OrderByDescending(e => e.OccurredAt).Take(50).ToListAsync(ct);
        return Ok(list);
    }
}
