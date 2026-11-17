using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Paging;
using PerfumexWms.Application.Reference;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>Managed Tracking Methods reference data.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/tracking-methods")]
[Authorize(Policy = "FullSession")]
public sealed class TrackingMethodsController(AppDbContext db) : ControllerBase
{
    [HttpGet, HasPermission("Item.View")]
    public async Task<ActionResult<PagedResult<TrackingMethodDto>>> List(
        [FromQuery] string? search,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken cancellationToken)
    {
        var pageNumber = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 50, 1, 100);

        var query = db.TrackingMethods.AsNoTracking().AsQueryable();
        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            query = query.Where(tm => tm.Code.Contains(term) || tm.Name.Contains(term) || (tm.NameAr != null && tm.NameAr.Contains(term)));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query.OrderBy(tm => tm.Code)
            .Skip((pageNumber - 1) * size)
            .Take(size)
            .Select(tm => new TrackingMethodDto(
                tm.Id, tm.Code, tm.Name, tm.NameAr, tm.RequiresBatch, tm.RequiresExpiry, tm.RequiresSerial, tm.Description, tm.IsActive))
            .ToListAsync(cancellationToken);

        return Ok(new PagedResult<TrackingMethodDto>(items, total, pageNumber, size));
    }

    [HttpGet("{id:guid}"), HasPermission("Item.View")]
    public async Task<ActionResult<TrackingMethodDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var item = await db.TrackingMethods.AsNoTracking()
            .Where(tm => tm.Id == id)
            .Select(tm => new TrackingMethodDto(
                tm.Id, tm.Code, tm.Name, tm.NameAr, tm.RequiresBatch, tm.RequiresExpiry, tm.RequiresSerial, tm.Description, tm.IsActive))
            .SingleOrDefaultAsync(cancellationToken);

        return item is null ? NotFound() : Ok(item);
    }
}
