using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Application.Paging;
using PerfumexWms.Application.QuickCreate;
using PerfumexWms.Application.Validation;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>Categories CRUD, tree view, cycle prevention, lookups, and quick creation.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/categories")]
[Authorize(Policy = "FullSession")]
public sealed class CategoriesController(
    AppDbContext db,
    IRequestValidator validator,
    IQuickCreator<QuickCreateCategoryRequest> quickCreator) : ControllerBase
{
    [HttpGet, HasPermission("Category.View")]
    public async Task<ActionResult<PagedResult<ItemCategoryDto>>> List(
        [FromQuery] string? search,
        [FromQuery] Guid? parentId,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken cancellationToken)
    {
        var pageNumber = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 50, 1, 200);

        var query = db.ItemCategories.AsNoTracking().AsQueryable();

        if (parentId.HasValue)
        {
            query = query.Where(c => c.ParentId == parentId.Value);
        }

        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            query = query.Where(c => c.Code.Contains(term) || c.Name.Contains(term) || (c.NameAr != null && c.NameAr.Contains(term)));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query.OrderBy(c => c.ParentId).ThenBy(c => c.Name)
            .Skip((pageNumber - 1) * size)
            .Take(size)
            .Select(c => new ItemCategoryDto(
                c.Id,
                c.Code,
                c.Name,
                c.NameAr,
                c.ParentId,
                c.Parent != null ? c.Parent.Name : null,
                c.DefaultStorageType,
                c.DefaultTrackingMethodId,
                c.DefaultTrackingMethod != null ? c.DefaultTrackingMethod.Name : null,
                c.DefaultUomId,
                c.DefaultUom != null ? c.DefaultUom.Code : null,
                c.Description,
                c.IsActive,
                c.Children.Count(ch => !ch.IsDeleted)))
            .ToListAsync(cancellationToken);

        return Ok(new PagedResult<ItemCategoryDto>(items, total, pageNumber, size));
    }

    [HttpGet("tree"), HasPermission("Category.View")]
    public async Task<ActionResult<IReadOnlyList<ItemCategoryTreeNode>>> GetTree(CancellationToken cancellationToken)
    {
        var allCategories = await db.ItemCategories
            .AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.Name)
            .ToListAsync(cancellationToken);

        var lookup = allCategories.ToLookup(c => c.ParentId);

        IReadOnlyList<ItemCategoryTreeNode> BuildChildren(Guid? parent)
        {
            return lookup[parent]
                .Select(c => new ItemCategoryTreeNode(
                    c.Id,
                    c.Code,
                    c.Name,
                    c.NameAr,
                    c.ParentId,
                    c.DefaultStorageType,
                    c.DefaultTrackingMethodId,
                    c.DefaultUomId,
                    c.IsActive,
                    BuildChildren(c.Id)))
                .ToList();
        }

        return Ok(BuildChildren(null));
    }

    [HttpGet("{id:guid}"), HasPermission("Category.View")]
    public async Task<ActionResult<ItemCategoryDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var item = await db.ItemCategories.AsNoTracking()
            .Where(c => c.Id == id)
            .Select(c => new ItemCategoryDto(
                c.Id,
                c.Code,
                c.Name,
                c.NameAr,
                c.ParentId,
                c.Parent != null ? c.Parent.Name : null,
                c.DefaultStorageType,
                c.DefaultTrackingMethodId,
                c.DefaultTrackingMethod != null ? c.DefaultTrackingMethod.Name : null,
                c.DefaultUomId,
                c.DefaultUom != null ? c.DefaultUom.Code : null,
                c.Description,
                c.IsActive,
                c.Children.Count(ch => !ch.IsDeleted)))
            .SingleOrDefaultAsync(cancellationToken);

        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost, HasPermission("Category.Create")]
    public async Task<ActionResult<ItemCategoryDto>> Create([FromBody] CreateItemCategoryRequest request, CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.ItemCategories.AnyAsync(c => c.Code == code, cancellationToken))
        {
            throw BusinessRuleErrors.CodeExists();
        }

        if (request.ParentId.HasValue && !await db.ItemCategories.AnyAsync(c => c.Id == request.ParentId.Value, cancellationToken))
        {
            throw new ValidationAppException([new FieldError("parentId", "category_parent_not_found", "Selected parent category does not exist.")]);
        }

        var category = new ItemCategory(
            code: code,
            name: request.Name,
            nameAr: request.NameAr,
            parentId: request.ParentId,
            defaultStorageType: request.DefaultStorageType,
            defaultTrackingMethodId: request.DefaultTrackingMethodId,
            defaultUomId: request.DefaultUomId,
            description: request.Description);

        db.ItemCategories.Add(category);
        await db.SaveChangesAsync(cancellationToken);

        var dto = new ItemCategoryDto(
            category.Id,
            category.Code,
            category.Name,
            category.NameAr,
            category.ParentId,
            null,
            category.DefaultStorageType,
            category.DefaultTrackingMethodId,
            null,
            category.DefaultUomId,
            null,
            category.Description,
            category.IsActive,
            0);

        return CreatedAtAction(nameof(Get), new { id = category.Id, version = "1.0" }, dto);
    }

    [HttpPut("{id:guid}"), HasPermission("Category.Edit")]
    public async Task<ActionResult<ItemCategoryDto>> Update(Guid id, [FromBody] UpdateItemCategoryRequest request, CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var category = await db.ItemCategories
            .Include(c => c.Children)
            .SingleOrDefaultAsync(c => c.Id == id, cancellationToken);

        if (category is null) return NotFound();

        // Cycle prevention: A category cannot be its own parent or a descendant of itself
        if (request.ParentId.HasValue)
        {
            if (request.ParentId.Value == id)
            {
                throw new ValidationAppException([new FieldError("parentId", "cycle_detected", "A category cannot be its own parent.")]);
            }

            // Climb up ancestor chain from proposed parent
            var currentAncestorId = request.ParentId;
            var visited = new HashSet<Guid> { id };

            while (currentAncestorId.HasValue)
            {
                if (visited.Contains(currentAncestorId.Value))
                {
                    throw new ValidationAppException([new FieldError("parentId", "cycle_detected", "Cannot assign parent: this would introduce a circular hierarchy cycle.")]);
                }

                visited.Add(currentAncestorId.Value);

                currentAncestorId = await db.ItemCategories
                    .AsNoTracking()
                    .Where(c => c.Id == currentAncestorId.Value)
                    .Select(c => c.ParentId)
                    .FirstOrDefaultAsync(cancellationToken);
            }
        }

        if (!string.IsNullOrWhiteSpace(request.Code))
        {
            var newCode = request.Code.Trim().ToUpperInvariant();
            if (newCode != category.Code)
            {
                if (await db.ItemCategories.AnyAsync(c => c.Code == newCode && c.Id != id, cancellationToken))
                {
                    throw BusinessRuleErrors.CodeExists();
                }
                category.UpdateCode(newCode);
            }
        }

        category.Update(
            request.Name,
            request.NameAr,
            request.ParentId,
            request.DefaultStorageType,
            request.DefaultTrackingMethodId,
            request.DefaultUomId,
            request.Description,
            request.IsActive);

        await db.SaveChangesAsync(cancellationToken);

        return Ok(new ItemCategoryDto(
            category.Id,
            category.Code,
            category.Name,
            category.NameAr,
            category.ParentId,
            null,
            category.DefaultStorageType,
            category.DefaultTrackingMethodId,
            null,
            category.DefaultUomId,
            null,
            category.Description,
            category.IsActive,
            category.Children.Count(c => !c.IsDeleted)));
    }

    [HttpDelete("{id:guid}"), HasPermission("Category.Edit")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var category = await db.ItemCategories
            .SingleOrDefaultAsync(c => c.Id == id, cancellationToken);

        if (category is null) return NotFound();

        // Recursively remove/soft-delete child categories so main categories can be deleted freely
        await DeleteCategoryAndDescendantsAsync(category.Id, cancellationToken);

        db.ItemCategories.Remove(category);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private async Task DeleteCategoryAndDescendantsAsync(Guid parentId, CancellationToken cancellationToken)
    {
        var children = await db.ItemCategories
            .Where(c => c.ParentId == parentId)
            .ToListAsync(cancellationToken);

        foreach (var child in children)
        {
            await DeleteCategoryAndDescendantsAsync(child.Id, cancellationToken);
            db.ItemCategories.Remove(child);
        }
    }

    [HttpGet("exists"), HasPermission("Category.View")]
    public async Task<ActionResult<DuplicateCheckResult>> Exists([FromQuery] string? code, [FromQuery] string? name, CancellationToken cancellationToken)
    {
        return Ok(await quickCreator.CheckDuplicateAsync(code, name, cancellationToken));
    }

    [HttpPost("quick"), HasPermission("Category.Create")]
    public async Task<ActionResult<LookupItem>> QuickCreate([FromBody] QuickCreateCategoryRequest request, CancellationToken cancellationToken)
    {
        var created = await quickCreator.CreateAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }
}
