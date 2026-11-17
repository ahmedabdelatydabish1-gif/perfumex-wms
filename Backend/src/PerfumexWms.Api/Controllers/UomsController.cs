using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Paging;
using PerfumexWms.Application.Reference;
using PerfumexWms.Application.Validation;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>Units of Measure (UOM) CRUD and lookups.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/uoms")]
[Authorize(Policy = "FullSession")]
public sealed class UomsController(AppDbContext db, IRequestValidator validator) : ControllerBase
{
    [HttpGet, HasPermission("Item.View")]
    public async Task<ActionResult<PagedResult<UomDto>>> List(
        [FromQuery] string? category,
        [FromQuery] string? search,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken cancellationToken)
    {
        var pageNumber = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 20, 1, 100);

        var query = db.Uoms.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(category))
        {
            query = query.Where(u => u.Category == category.Trim());
        }

        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            query = query.Where(u => u.Code.Contains(term) || u.Name.Contains(term) || (u.NameAr != null && u.NameAr.Contains(term)) || (u.Symbol != null && u.Symbol.Contains(term)));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query.OrderBy(u => u.Category).ThenBy(u => u.Code)
            .Skip((pageNumber - 1) * size)
            .Take(size)
            .Select(u => new UomDto(u.Id, u.Code, u.Name, u.NameAr, u.Symbol, u.Category, u.DecimalPlaces, u.IsActive))
            .ToListAsync(cancellationToken);

        return Ok(new PagedResult<UomDto>(items, total, pageNumber, size));
    }

    [HttpGet("{id:guid}"), HasPermission("Item.View")]
    public async Task<ActionResult<UomDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var item = await db.Uoms.AsNoTracking()
            .Where(u => u.Id == id)
            .Select(u => new UomDto(u.Id, u.Code, u.Name, u.NameAr, u.Symbol, u.Category, u.DecimalPlaces, u.IsActive))
            .SingleOrDefaultAsync(cancellationToken);

        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost, HasPermission("Item.Create")]
    public async Task<ActionResult<UomDto>> Create([FromBody] CreateUomRequest request, CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Uoms.AnyAsync(u => u.Code == code, cancellationToken))
        {
            throw BusinessRuleErrors.CodeExists();
        }

        var uom = new Uom(
            code: code,
            name: request.Name,
            nameAr: request.NameAr,
            symbol: request.Symbol,
            category: request.Category,
            decimalPlaces: request.DecimalPlaces);

        db.Uoms.Add(uom);
        await db.SaveChangesAsync(cancellationToken);

        var dto = new UomDto(uom.Id, uom.Code, uom.Name, uom.NameAr, uom.Symbol, uom.Category, uom.DecimalPlaces, uom.IsActive);
        return CreatedAtAction(nameof(Get), new { id = uom.Id, version = "1.0" }, dto);
    }

    [HttpPut("{id:guid}"), HasPermission("Item.Edit")]
    public async Task<ActionResult<UomDto>> Update(Guid id, [FromBody] UpdateUomRequest request, CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var uom = await db.Uoms.SingleOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (uom is null) return NotFound();

        uom.Update(
            request.Name,
            request.NameAr,
            request.Symbol,
            request.Category,
            request.DecimalPlaces,
            request.IsActive);

        await db.SaveChangesAsync(cancellationToken);

        return Ok(new UomDto(uom.Id, uom.Code, uom.Name, uom.NameAr, uom.Symbol, uom.Category, uom.DecimalPlaces, uom.IsActive));
    }

    [HttpDelete("{id:guid}"), HasPermission("Item.Edit")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken cancellationToken)
    {
        var uom = await db.Uoms.SingleOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (uom is null) return NotFound();

        uom.Deactivate();
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }
}
