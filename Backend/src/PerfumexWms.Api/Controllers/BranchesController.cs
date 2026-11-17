using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Organization;
using PerfumexWms.Domain.Companies;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>Branches of the caller's companies. A branch always belongs to one company, which cannot change after creation.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/branches")]
[Authorize(Policy = "FullSession")]
public sealed class BranchesController(AppDbContext db) : ControllerBase
{
    [HttpGet, HasPermission("Branch.View")]
    public async Task<ActionResult<OrganizationPage<BranchDto>>> List(
        [FromQuery] Guid? companyId, [FromQuery] string? search, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken)
    {
        var (pageNumber, size) = OrganizationRules.Paging(page, pageSize);
        var query = db.Branches.AsNoTracking().AsQueryable();
        if (companyId is { } company) query = query.Where(branch => branch.CompanyId == company);
        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term)) query = query.Where(branch => branch.Code.Contains(term) || branch.Name.Contains(term));

        var total = await query.CountAsync(cancellationToken);
        var items = await query.OrderBy(branch => branch.Code)
            .Skip((pageNumber - 1) * size).Take(size)
            .Select(branch => new BranchDto(branch.Id, branch.CompanyId, branch.Code, branch.Name, branch.Address, branch.ManagerUserId,
                branch.ContactName, branch.ContactEmail, branch.ContactPhone, branch.IsActive))
            .ToListAsync(cancellationToken);
        return Ok(new OrganizationPage<BranchDto>(items, total, pageNumber, size));
    }

    [HttpGet("{id:guid}"), HasPermission("Branch.View")]
    public async Task<ActionResult<BranchDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var branch = await db.Branches.AsNoTracking().Where(x => x.Id == id).SingleOrDefaultAsync(cancellationToken);
        return branch is null ? NotFound() : Ok(Map(branch));
    }

    [HttpPost, HasPermission("Branch.Create")]
    public async Task<ActionResult<BranchDto>> Create([FromBody] BranchRequest request, CancellationToken cancellationToken)
    {
        if (request.CompanyId is not { } companyId) throw OrganizationRules.Invalid("companyId", MessageKeys.Required);
        var code = OrganizationRules.Code(request.Code, "code");
        var name = OrganizationRules.RequiredText(request.Name, "name", 200);
        if (!await db.Companies.AnyAsync(company => company.Id == companyId, cancellationToken))
        {
            throw OrganizationRules.Invalid("companyId", MessageKeys.InvalidValue);
        }

        if (await db.Branches.IgnoreQueryFilters().AnyAsync(x => x.CompanyId == companyId && x.Code == code && !x.IsDeleted, cancellationToken))
        {
            throw OrganizationRules.Invalid("code", MessageKeys.CodeExists);
        }

        await EnsureManagerAsync(request.ManagerUserId, cancellationToken);
        var branch = OrganizationRules.Guard("code", () => new Branch(
            companyId, code, name,
            OrganizationRules.OptionalText(request.Address, "address", 1000),
            OrganizationRules.OptionalText(request.ContactName, "contactName", 200),
            OrganizationRules.OptionalText(request.ContactEmail, "contactEmail", 320),
            OrganizationRules.OptionalText(request.ContactPhone, "contactPhone", 50),
            request.IsActive,
            request.ManagerUserId));

        db.Branches.Add(branch);
        await db.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(Get), new { id = branch.Id, version = "1.0" }, Map(branch));
    }

    [HttpPut("{id:guid}"), HasPermission("Branch.Edit")]
    public async Task<ActionResult<BranchDto>> Update(Guid id, [FromBody] BranchRequest request, CancellationToken cancellationToken)
    {
        var branch = await db.Branches.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (branch is null) return NotFound();

        var code = OrganizationRules.Code(request.Code, "code");
        var name = OrganizationRules.RequiredText(request.Name, "name", 200);
        if (await db.Branches.IgnoreQueryFilters().AnyAsync(x => x.CompanyId == branch.CompanyId && x.Code == code && x.Id != id && !x.IsDeleted, cancellationToken))
        {
            throw OrganizationRules.Invalid("code", MessageKeys.CodeExists);
        }

        await EnsureManagerAsync(request.ManagerUserId, cancellationToken);
        branch.UpdateDetails(
            code, name,
            OrganizationRules.OptionalText(request.Address, "address", 1000),
            request.ManagerUserId,
            OrganizationRules.OptionalText(request.ContactName, "contactName", 200),
            OrganizationRules.OptionalText(request.ContactEmail, "contactEmail", 320),
            OrganizationRules.OptionalText(request.ContactPhone, "contactPhone", 50),
            request.IsActive);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(Map(branch));
    }

    [HttpDelete("{id:guid}"), HasPermission("Branch.Edit")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken cancellationToken)
    {
        var branch = await db.Branches.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (branch is null) return NotFound();
        branch.SetActive(false);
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

    private static BranchDto Map(Branch branch) => new(branch.Id, branch.CompanyId, branch.Code, branch.Name, branch.Address,
        branch.ManagerUserId, branch.ContactName, branch.ContactEmail, branch.ContactPhone, branch.IsActive);
}
