using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Paging;
using PerfumexWms.Application.Reference;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>Managed Product Types reference data.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/product-types")]
[Authorize(Policy = "FullSession")]
public sealed class ProductTypesController(AppDbContext db) : ControllerBase
{
    [HttpGet, HasPermission("Item.View")]
    public async Task<ActionResult<PagedResult<ProductTypeDto>>> List(
        [FromQuery] string? search,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken cancellationToken)
    {
        var pageNumber = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 50, 1, 100);

        var query = db.ProductTypes.AsNoTracking().AsQueryable();
        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            query = query.Where(pt => pt.Code.Contains(term) || pt.Name.Contains(term) || (pt.NameAr != null && pt.NameAr.Contains(term)));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query.OrderBy(pt => pt.Code)
            .Skip((pageNumber - 1) * size)
            .Take(size)
            .Select(pt => new ProductTypeDto(pt.Id, pt.Code, pt.Name, pt.NameAr, pt.Description, pt.IsActive))
            .ToListAsync(cancellationToken);

        return Ok(new PagedResult<ProductTypeDto>(items, total, pageNumber, size));
    }

    [HttpGet("{id:guid}"), HasPermission("Item.View")]
    public async Task<ActionResult<ProductTypeDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var item = await db.ProductTypes.AsNoTracking()
            .Where(pt => pt.Id == id)
            .Select(pt => new ProductTypeDto(pt.Id, pt.Code, pt.Name, pt.NameAr, pt.Description, pt.IsActive))
            .SingleOrDefaultAsync(cancellationToken);

        return item is null ? NotFound() : Ok(item);
    }
}
