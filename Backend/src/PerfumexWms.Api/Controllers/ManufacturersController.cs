using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Application.Paging;
using PerfumexWms.Application.QuickCreate;
using PerfumexWms.Application.Reference;
using PerfumexWms.Application.Validation;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>Manufacturers CRUD, lookups, duplicate pre-check and quick creation.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/manufacturers")]
[Authorize(Policy = "FullSession")]
public sealed class ManufacturersController(
    AppDbContext db,
    IRequestValidator validator,
    IQuickCreator<QuickCreateManufacturerRequest> quickCreator) : ControllerBase
{
    [HttpGet, HasPermission("Item.View")]
    public async Task<ActionResult<PagedResult<ManufacturerDto>>> List(
        [FromQuery] string? search,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken cancellationToken)
    {
        var pageNumber = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 20, 1, 100);

        var query = db.Manufacturers.AsNoTracking().AsQueryable();
        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            query = query.Where(m => m.Code.Contains(term) || m.Name.Contains(term) || (m.NameAr != null && m.NameAr.Contains(term)));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query.OrderBy(m => m.Name)
            .Skip((pageNumber - 1) * size)
            .Take(size)
            .Select(m => new ManufacturerDto(
                m.Id, m.Code, m.Name, m.NameAr, m.CountryCode, m.Website, m.ContactEmail, m.ContactPhone, m.Description, m.IsActive))
            .ToListAsync(cancellationToken);

        return Ok(new PagedResult<ManufacturerDto>(items, total, pageNumber, size));
    }

    [HttpGet("{id:guid}"), HasPermission("Item.View")]
    public async Task<ActionResult<ManufacturerDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var item = await db.Manufacturers.AsNoTracking()
            .Where(m => m.Id == id)
            .Select(m => new ManufacturerDto(
                m.Id, m.Code, m.Name, m.NameAr, m.CountryCode, m.Website, m.ContactEmail, m.ContactPhone, m.Description, m.IsActive))
            .SingleOrDefaultAsync(cancellationToken);

        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost, HasPermission("Item.Create")]
    public async Task<ActionResult<ManufacturerDto>> Create([FromBody] CreateManufacturerRequest request, CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Manufacturers.AnyAsync(m => m.Code == code, cancellationToken))
        {
            throw BusinessRuleErrors.CodeExists();
        }

        var manufacturer = new Manufacturer(
            code: code,
            name: request.Name,
            nameAr: request.NameAr,
            countryCode: request.CountryCode,
            website: request.Website,
            contactEmail: request.ContactEmail,
            contactPhone: request.ContactPhone,
            description: request.Description);

        db.Manufacturers.Add(manufacturer);
        await db.SaveChangesAsync(cancellationToken);

        var dto = new ManufacturerDto(
            manufacturer.Id, manufacturer.Code, manufacturer.Name, manufacturer.NameAr, manufacturer.CountryCode,
            manufacturer.Website, manufacturer.ContactEmail, manufacturer.ContactPhone, manufacturer.Description, manufacturer.IsActive);

        return CreatedAtAction(nameof(Get), new { id = manufacturer.Id, version = "1.0" }, dto);
    }

    [HttpPut("{id:guid}"), HasPermission("Item.Edit")]
    public async Task<ActionResult<ManufacturerDto>> Update(Guid id, [FromBody] UpdateManufacturerRequest request, CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var manufacturer = await db.Manufacturers.SingleOrDefaultAsync(m => m.Id == id, cancellationToken);
        if (manufacturer is null) return NotFound();

        manufacturer.Update(
            request.Name,
            request.NameAr,
            request.CountryCode,
            request.Website,
            request.ContactEmail,
            request.ContactPhone,
            request.Description,
            request.IsActive);

        await db.SaveChangesAsync(cancellationToken);

        return Ok(new ManufacturerDto(
            manufacturer.Id, manufacturer.Code, manufacturer.Name, manufacturer.NameAr, manufacturer.CountryCode,
            manufacturer.Website, manufacturer.ContactEmail, manufacturer.ContactPhone, manufacturer.Description, manufacturer.IsActive));
    }

    [HttpDelete("{id:guid}"), HasPermission("Item.Edit")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken cancellationToken)
    {
        var manufacturer = await db.Manufacturers.SingleOrDefaultAsync(m => m.Id == id, cancellationToken);
        if (manufacturer is null) return NotFound();

        manufacturer.Deactivate();
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpGet("exists"), HasPermission("Item.View")]
    public async Task<ActionResult<DuplicateCheckResult>> Exists([FromQuery] string? code, [FromQuery] string? name, CancellationToken cancellationToken)
    {
        return Ok(await quickCreator.CheckDuplicateAsync(code, name, cancellationToken));
    }

    [HttpPost("quick"), HasPermission("Item.Create")]
    public async Task<ActionResult<LookupItem>> QuickCreate([FromBody] QuickCreateManufacturerRequest request, CancellationToken cancellationToken)
    {
        var created = await quickCreator.CreateAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }
}
