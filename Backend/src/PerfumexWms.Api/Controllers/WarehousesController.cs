using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Organization;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>Warehouses CRUD. A warehouse belongs to a branch of its company. Quick-create lives in WarehousesQuickCreateController.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/warehouses")]
[Authorize(Policy = "FullSession")]
public sealed class WarehousesController(AppDbContext db) : ControllerBase
{
    [HttpGet, HasPermission("Warehouse.View")]
    public async Task<ActionResult<OrganizationPage<WarehouseDto>>> List(
        [FromQuery] Guid? companyId, [FromQuery] Guid? branchId, [FromQuery] string? search,
        [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken)
    {
        var (pageNumber, size) = OrganizationRules.Paging(page, pageSize);
        var query = db.Warehouses.AsNoTracking().AsQueryable();
        if (companyId is { } company) query = query.Where(warehouse => warehouse.CompanyId == company);
        if (branchId is { } branch) query = query.Where(warehouse => warehouse.BranchId == branch);
        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term)) query = query.Where(warehouse => warehouse.Code.Contains(term) || warehouse.Name.Contains(term));

        var total = await query.CountAsync(cancellationToken);
        var items = await query.OrderBy(warehouse => warehouse.Code)
            .Skip((pageNumber - 1) * size).Take(size)
            .Select(warehouse => new WarehouseDto(warehouse.Id, warehouse.CompanyId, warehouse.BranchId, warehouse.Code, warehouse.Name,
                warehouse.Type, warehouse.Address, warehouse.ManagerUserId, warehouse.Capacity, warehouse.IsActive))
            .ToListAsync(cancellationToken);
        return Ok(new OrganizationPage<WarehouseDto>(items, total, pageNumber, size));
    }

    [HttpGet("{id:guid}"), HasPermission("Warehouse.View")]
    public async Task<ActionResult<WarehouseDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var warehouse = await db.Warehouses.AsNoTracking().Where(x => x.Id == id).SingleOrDefaultAsync(cancellationToken);
        return warehouse is null ? NotFound() : Ok(Map(warehouse));
    }

    [HttpPost, HasPermission("Warehouse.Create")]
    public async Task<ActionResult<WarehouseDto>> Create([FromBody] WarehouseRequest request, CancellationToken cancellationToken)
    {
        if (request.CompanyId is not { } companyId) throw OrganizationRules.Invalid("companyId", MessageKeys.Required);
        if (request.BranchId is not { } branchId) throw OrganizationRules.Invalid("branchId", MessageKeys.Required);
        var code = OrganizationRules.Code(request.Code, "code");
        var name = OrganizationRules.RequiredText(request.Name, "name", 200);
        var type = OrganizationRules.RequiredText(request.Type, "type", 50);

        if (!await db.Branches.AnyAsync(branch => branch.Id == branchId && branch.CompanyId == companyId, cancellationToken))
        {
            throw OrganizationRules.Invalid("branchId", MessageKeys.InvalidValue);
        }

        if (await db.Warehouses.IgnoreQueryFilters().AnyAsync(x => x.CompanyId == companyId && x.Code == code && !x.IsDeleted, cancellationToken))
        {
            throw OrganizationRules.Invalid("code", MessageKeys.CodeExists);
        }

        await EnsureManagerAsync(request.ManagerUserId, cancellationToken);
        var warehouse = OrganizationRules.Guard("code", () => new Warehouse(
            companyId, branchId, code, name, type,
            OrganizationRules.OptionalText(request.Address, "address", 1000),
            request.ManagerUserId, request.Capacity, request.IsActive));

        db.Warehouses.Add(warehouse);
        await db.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(Get), new { id = warehouse.Id, version = "1.0" }, Map(warehouse));
    }

    [HttpPut("{id:guid}"), HasPermission("Warehouse.Edit")]
    public async Task<ActionResult<WarehouseDto>> Update(Guid id, [FromBody] WarehouseRequest request, CancellationToken cancellationToken)
    {
        var warehouse = await db.Warehouses.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (warehouse is null) return NotFound();

        var code = OrganizationRules.Code(request.Code, "code");
        var name = OrganizationRules.RequiredText(request.Name, "name", 200);
        var type = OrganizationRules.RequiredText(request.Type, "type", 50);
        if (await db.Warehouses.IgnoreQueryFilters().AnyAsync(x => x.CompanyId == warehouse.CompanyId && x.Code == code && x.Id != id && !x.IsDeleted, cancellationToken))
        {
            throw OrganizationRules.Invalid("code", MessageKeys.CodeExists);
        }

        await EnsureManagerAsync(request.ManagerUserId, cancellationToken);
        var address = OrganizationRules.OptionalText(request.Address, "address", 1000);
        warehouse.UpdateDetails(code, name, type, address, request.ManagerUserId, request.Capacity, request.IsActive);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(Map(warehouse));
    }

    [HttpDelete("{id:guid}"), HasPermission("Warehouse.Edit")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken cancellationToken)
    {
        var warehouse = await db.Warehouses.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (warehouse is null) return NotFound();
        warehouse.SetActive(false);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private async Task EnsureManagerAsync(Guid? managerUserId, CancellationToken cancellationToken)
    {
        if (managerUserId is not { } managerId) return;
        if (!await db.Users.AnyAsync(user => user.Id == managerId && user.IsActive, cancellationToken))
        {
            throw OrganizationRules.Invalid("managerUserId", MessageKeys.InvalidValue);
        }
    }

    private static WarehouseDto Map(Warehouse warehouse) => new(warehouse.Id, warehouse.CompanyId, warehouse.BranchId, warehouse.Code,
        warehouse.Name, warehouse.Type, warehouse.Address, warehouse.ManagerUserId, warehouse.Capacity, warehouse.IsActive);
}
