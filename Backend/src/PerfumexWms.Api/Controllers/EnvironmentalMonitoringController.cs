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

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Safety.View")]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/environmental-monitoring")]
[Authorize(Policy = "FullSession")]
public sealed class EnvironmentalMonitoringController(AppDbContext db) : ControllerBase
{
    [HttpGet("readings")]
    public async Task<ActionResult<List<EnvironmentalReadingDto>>> GetReadings(
        [FromQuery] Guid? locationId,
        [FromQuery] string? readingType,
        [FromQuery] bool? alertsOnly,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken ct)
    {
        var q = db.EnvironmentalReadings.AsNoTracking().AsQueryable();
        if (locationId.HasValue) q = q.Where(r => r.LocationId == locationId.Value);
        if (!string.IsNullOrWhiteSpace(readingType)) q = q.Where(r => r.ReadingType == readingType);
        if (alertsOnly == true) q = q.Where(r => r.IsAlert);
        if (from.HasValue) q = q.Where(r => r.RecordedAt >= from.Value);
        if (to.HasValue) q = q.Where(r => r.RecordedAt <= to.Value);

        var list = await q.OrderByDescending(r => r.RecordedAt).Take(100)
            .Join(db.Locations, r => r.LocationId, l => l.Id, (r, l) => new EnvironmentalReadingDto(
                r.Id, r.LocationId, l.Code, r.ReadingType, r.Value, r.Source,
                r.MinThreshold, r.MaxThreshold, r.RecordedAt, r.IsAlert, r.CorrectiveAction
            ))
            .ToListAsync(ct);

        return Ok(list);
    }

    [HasPermission("Safety.Edit")]
    [HttpPost("readings")]
    public async Task<ActionResult<EnvironmentalReadingDto>> RecordReading([FromBody] RecordEnvironmentalReadingRequest req, CancellationToken ct)
    {
        var loc = await db.Locations.FirstOrDefaultAsync(l => l.Id == req.LocationId, ct);
        if (loc == null) return NotFound(new { error = "Location not found" });

        var min = req.MinThreshold ?? (req.ReadingType == "Temperature" ? loc.MinTemperature : loc.MinHumidity);
        var max = req.MaxThreshold ?? (req.ReadingType == "Temperature" ? loc.MaxTemperature : loc.MaxHumidity);

        var reading = new EnvironmentalReading(req.LocationId, req.ReadingType, req.Value, req.Source, min, max);
        db.EnvironmentalReadings.Add(reading);
        await db.SaveChangesAsync(ct);

        return Ok(new EnvironmentalReadingDto(
            reading.Id, reading.LocationId, loc.Code, reading.ReadingType, reading.Value,
            reading.Source, reading.MinThreshold, reading.MaxThreshold, reading.RecordedAt, reading.IsAlert, reading.CorrectiveAction
        ));
    }

    [HasPermission("Safety.Edit")]
    [HttpPost("readings/{id:guid}/corrective-action")]
    public async Task<ActionResult<object>> RecordCorrectiveAction(Guid id, [FromBody] RecordCorrectiveActionRequest req, CancellationToken ct)
    {
        var reading = await db.EnvironmentalReadings.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (reading == null) return NotFound();

        reading.SetCorrectiveAction(req.CorrectiveAction);
        await db.SaveChangesAsync(ct);
        return Ok(new { success = true, readingId = id, correctiveAction = req.CorrectiveAction });
    }
}
