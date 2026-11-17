using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Organization;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>
/// Users CRUD with their roles, companies, branches, warehouses and defaults. Memberships are only changed inside the
/// caller's scope, and a caller can grant a role only when they hold every permission in it.
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/users")]
[Authorize(Policy = "FullSession")]
public sealed class UsersController(
    AppDbContext db,
    ICurrentUser currentUser,
    PasswordSecurityService passwords,
    IPermissionAuthorizer permissions) : ControllerBase
{
    [HttpGet, HasPermission("User.View")]
    public async Task<ActionResult<OrganizationPage<UserListItem>>> List(
        [FromQuery] string? search, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken)
    {
        var (pageNumber, size) = OrganizationRules.Paging(page, pageSize);
        var query = db.Users.AsNoTracking().AsQueryable();
        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            query = query.Where(user => user.UserName.Contains(term) || user.Email.Contains(term) || user.DisplayName.Contains(term));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query.OrderBy(user => user.UserName)
            .Skip((pageNumber - 1) * size).Take(size)
            .Select(user => new UserListItem(user.Id, user.UserName, user.Email, user.DisplayName, user.IsActive))
            .ToListAsync(cancellationToken);
        return Ok(new OrganizationPage<UserListItem>(items, total, pageNumber, size));
    }

    [HttpGet("{id:guid}"), HasPermission("User.View")]
    public async Task<ActionResult<UserDetail>> Get(Guid id, CancellationToken cancellationToken)
    {
        var user = await db.Users.AsNoTracking().Where(x => x.Id == id)
            .Select(x => new { x.Id, x.UserName, x.Email, x.DisplayName, x.IsActive })
            .SingleOrDefaultAsync(cancellationToken);
        if (user is null) return NotFound();
        return Ok(await LoadDetailAsync(user.Id, user.UserName, user.Email, user.DisplayName, user.IsActive, cancellationToken));
    }

    [HttpPost, HasPermission("User.Create")]
    public async Task<ActionResult<UserDetail>> Create([FromBody] UserRequest request, CancellationToken cancellationToken)
    {
        var userName = OrganizationRules.RequiredText(request.UserName, "userName", 100);
        var email = OrganizationRules.RequiredText(request.Email, "email", 320).ToLowerInvariant();
        var displayName = OrganizationRules.RequiredText(request.DisplayName, "displayName", 200);
        var password = request.InitialPassword ?? string.Empty;
        if (password.Length == 0) throw OrganizationRules.Invalid("initialPassword", MessageKeys.Required);
        if (passwords.Validate(password).Count > 0) throw OrganizationRules.Invalid("initialPassword", MessageKeys.InvalidValue);

        if (await db.Users.IgnoreQueryFilters().AnyAsync(x => (x.UserName == userName || x.Email == email) && !x.IsDeleted, cancellationToken))
        {
            throw OrganizationRules.Invalid("userName", MessageKeys.CodeExists);
        }

        var user = new User(userName, email, displayName, request.IsActive);
        user.SetPasswordHash(passwords.Hash(password), DateTime.UtcNow);
        db.Users.Add(user);
        await SyncMembershipsAsync(user, request, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(Get), new { id = user.Id, version = "1.0" },
            await LoadDetailAsync(user.Id, user.UserName, user.Email, user.DisplayName, user.IsActive, cancellationToken));
    }

    [HttpPut("{id:guid}"), HasPermission("User.Edit")]
    public async Task<ActionResult<UserDetail>> Update(Guid id, [FromBody] UserRequest request, CancellationToken cancellationToken)
    {
        // The user query applies the company filter, so a user outside the caller's companies is not found.
        var user = await db.Users.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (user is null) return NotFound();

        var email = OrganizationRules.RequiredText(request.Email, "email", 320).ToLowerInvariant();
        var displayName = OrganizationRules.RequiredText(request.DisplayName, "displayName", 200);
        if (await db.Users.IgnoreQueryFilters().AnyAsync(x => x.Email == email && x.Id != id && !x.IsDeleted, cancellationToken))
        {
            throw OrganizationRules.Invalid("email", MessageKeys.CodeExists);
        }

        user.UpdateProfile(email, displayName, request.IsActive);
        await SyncMembershipsAsync(user, request, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        permissions.Invalidate(user.Id);

        return Ok(await LoadDetailAsync(user.Id, user.UserName, user.Email, user.DisplayName, user.IsActive, cancellationToken));
    }

    [HttpDelete("{id:guid}"), HasPermission("User.Edit")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken cancellationToken)
    {
        var user = await db.Users.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (user is null) return NotFound();
        user.UpdateProfile(user.Email, user.DisplayName, false);
        await db.SaveChangesAsync(cancellationToken);
        permissions.Invalidate(user.Id);
        return NoContent();
    }

    /// <summary>Makes the stored memberships match the request. Only links inside the caller's scope are changed.</summary>
    private async Task SyncMembershipsAsync(User user, UserRequest request, CancellationToken cancellationToken)
    {
        var roleIds = (request.RoleIds ?? []).Distinct().ToHashSet();
        await EnsureCanDelegateAsync(roleIds, cancellationToken);
        var activeRoles = await db.Roles.AsNoTracking().Where(role => roleIds.Contains(role.Id) && role.IsActive).Select(role => role.Id).ToListAsync(cancellationToken);
        if (activeRoles.Count != roleIds.Count) throw OrganizationRules.Invalid("roleIds", MessageKeys.InvalidValue);

        var roleLinks = await db.UserRoles.IgnoreQueryFilters().Where(link => link.UserId == user.Id).ToListAsync(cancellationToken);
        foreach (var link in roleLinks.Where(link => !link.IsDeleted && !roleIds.Contains(link.RoleId))) link.MarkDeleted();
        foreach (var link in roleLinks.Where(link => link.IsDeleted && roleIds.Contains(link.RoleId))) link.Restore();
        foreach (var roleId in roleIds.Except(roleLinks.Select(link => link.RoleId))) db.UserRoles.Add(new UserRole(user.Id, roleId));

        var companyIds = (request.CompanyIds ?? []).Distinct().ToHashSet();
        if (companyIds.Count == 0) throw OrganizationRules.Invalid("companyIds", MessageKeys.CompanyRequired);
        if (companyIds.Any(id => !currentUser.CompanyIds.Contains(id))) throw new ScopeForbiddenException();
        var visibleCompanies = await db.Companies.AsNoTracking().Where(company => companyIds.Contains(company.Id)).Select(company => company.Id).ToListAsync(cancellationToken);
        if (visibleCompanies.Count != companyIds.Count) throw OrganizationRules.Invalid("companyIds", MessageKeys.InvalidValue);

        var companyLinks = await db.UserCompanies.IgnoreQueryFilters().Where(link => link.UserId == user.Id).ToListAsync(cancellationToken);
        foreach (var link in companyLinks.Where(link => !link.IsDeleted && currentUser.CompanyIds.Contains(link.CompanyId) && !companyIds.Contains(link.CompanyId))) link.MarkDeleted();
        foreach (var link in companyLinks.Where(link => link.IsDeleted && companyIds.Contains(link.CompanyId))) link.Restore();
        foreach (var companyId in companyIds.Except(companyLinks.Select(link => link.CompanyId))) db.UserCompanies.Add(new UserCompany(user.Id, companyId));

        var branchPairs = (request.Branches ?? []).Select(scope => new BranchScope(scope.CompanyId, scope.BranchId)).Distinct().ToList();
        if (branchPairs.Any(pair => !companyIds.Contains(pair.CompanyId))) throw OrganizationRules.Invalid("branches", MessageKeys.BranchNotInScope);
        var branchIds = branchPairs.Select(pair => pair.BranchId).ToList();
        var branches = await db.Branches.AsNoTracking().Where(branch => branchIds.Contains(branch.Id)).Select(branch => new { branch.Id, branch.CompanyId }).ToListAsync(cancellationToken);
        if (branchPairs.Any(pair => !branches.Any(branch => branch.Id == pair.BranchId && branch.CompanyId == pair.CompanyId)))
        {
            throw OrganizationRules.Invalid("branches", MessageKeys.InvalidValue);
        }

        var branchLinks = await db.UserBranches.IgnoreQueryFilters().Where(link => link.UserId == user.Id).ToListAsync(cancellationToken);
        foreach (var link in branchLinks.Where(link => !link.IsDeleted && currentUser.CompanyIds.Contains(link.CompanyId) && !branchPairs.Contains(new BranchScope(link.CompanyId, link.BranchId)))) link.MarkDeleted();
        foreach (var link in branchLinks.Where(link => link.IsDeleted && branchPairs.Contains(new BranchScope(link.CompanyId, link.BranchId)))) link.Restore();
        foreach (var pair in branchPairs.Where(pair => !branchLinks.Any(link => link.CompanyId == pair.CompanyId && link.BranchId == pair.BranchId)))
        {
            db.UserBranches.Add(new UserBranch(user.Id, pair.CompanyId, pair.BranchId));
        }

        var warehouseIds = (request.WarehouseIds ?? []).Distinct().ToHashSet();
        var warehouses = await db.Warehouses.AsNoTracking().Where(warehouse => warehouseIds.Contains(warehouse.Id)).Select(warehouse => new { warehouse.Id, warehouse.CompanyId }).ToListAsync(cancellationToken);
        if (warehouses.Count != warehouseIds.Count || warehouses.Any(warehouse => !companyIds.Contains(warehouse.CompanyId)))
        {
            throw OrganizationRules.Invalid("warehouseIds", MessageKeys.InvalidValue);
        }

        var warehouseLinks = await db.UserWarehouses.IgnoreQueryFilters().Where(link => link.UserId == user.Id).ToListAsync(cancellationToken);
        foreach (var link in warehouseLinks.Where(link => !link.IsDeleted && currentUser.CompanyIds.Contains(link.CompanyId) && !warehouseIds.Contains(link.WarehouseId))) link.MarkDeleted();
        foreach (var link in warehouseLinks.Where(link => link.IsDeleted && warehouseIds.Contains(link.WarehouseId))) link.Restore();
        foreach (var warehouse in warehouses.Where(warehouse => !warehouseLinks.Any(link => link.WarehouseId == warehouse.Id)))
        {
            db.UserWarehouses.Add(new UserWarehouse(user.Id, warehouse.CompanyId, warehouse.Id));
        }

        await SyncDefaultsAsync(user, request, companyIds, branchPairs, warehouses.Select(warehouse => (warehouse.Id, warehouse.CompanyId)).ToList(), cancellationToken);
    }

    private async Task SyncDefaultsAsync(
        User user,
        UserRequest request,
        HashSet<Guid> companyIds,
        IReadOnlyList<BranchScope> branchPairs,
        IReadOnlyList<(Guid Id, Guid CompanyId)> warehouses,
        CancellationToken cancellationToken)
    {
        var language = string.IsNullOrWhiteSpace(request.Language) ? "en" : request.Language;
        if (request.DefaultCompanyId is { } defaultCompany && !companyIds.Contains(defaultCompany))
        {
            throw OrganizationRules.Invalid("defaultCompanyId", MessageKeys.InvalidValue);
        }

        if (request.DefaultBranchId is { } defaultBranch && !branchPairs.Any(pair => pair.BranchId == defaultBranch && pair.CompanyId == request.DefaultCompanyId))
        {
            throw OrganizationRules.Invalid("defaultBranchId", MessageKeys.InvalidValue);
        }

        if (request.DefaultWarehouseId is { } defaultWarehouse && !warehouses.Any(warehouse => warehouse.Id == defaultWarehouse && warehouse.CompanyId == request.DefaultCompanyId))
        {
            throw OrganizationRules.Invalid("defaultWarehouseId", MessageKeys.InvalidValue);
        }

        var defaults = await db.UserDefaults.IgnoreQueryFilters().SingleOrDefaultAsync(x => x.UserId == user.Id, cancellationToken);
        if (defaults is null)
        {
            defaults = OrganizationRules.Guard("language", () => new UserDefaults(user.Id, language));
            db.UserDefaults.Add(defaults);
        }

        OrganizationRules.Guard("language", () =>
        {
            defaults.SetDefaults(request.DefaultCompanyId, request.DefaultBranchId, request.DefaultWarehouseId, language);
            return defaults;
        });
    }

    /// <summary>A caller may only grant roles whose permissions they hold themselves.</summary>
    private async Task EnsureCanDelegateAsync(IReadOnlyCollection<Guid> roleIds, CancellationToken cancellationToken)
    {
        if (roleIds.Count == 0) return;
        var wanted = await db.RolePermissions.AsNoTracking()
            .Where(link => roleIds.Contains(link.RoleId) && link.Permission.IsActive)
            .Select(link => link.Permission.Code).Distinct().ToListAsync(cancellationToken);

        if (!Guid.TryParse(currentUser.UserId, out var actor)) throw new PermissionDeniedException();
        var held = await db.UserRoles.AsNoTracking()
            .Where(link => link.UserId == actor && link.Role.IsActive)
            .SelectMany(link => link.Role.Permissions)
            .Where(link => link.Permission.IsActive)
            .Select(link => link.Permission.Code).Distinct().ToListAsync(cancellationToken);

        if (wanted.Any(code => !held.Contains(code))) throw new PermissionDeniedException();
    }

    private async Task<UserDetail> LoadDetailAsync(Guid id, string userName, string email, string displayName, bool isActive, CancellationToken cancellationToken)
    {
        var roleIds = await db.UserRoles.AsNoTracking().Where(link => link.UserId == id).Select(link => link.RoleId).ToListAsync(cancellationToken);
        var companyIds = await db.UserCompanies.AsNoTracking().Where(link => link.UserId == id).Select(link => link.CompanyId).ToListAsync(cancellationToken);
        var branches = await db.UserBranches.AsNoTracking().Where(link => link.UserId == id)
            .Select(link => new BranchScope(link.CompanyId, link.BranchId)).ToListAsync(cancellationToken);
        var warehouseIds = await db.UserWarehouses.AsNoTracking().Where(link => link.UserId == id).Select(link => link.WarehouseId).ToListAsync(cancellationToken);
        var defaults = await db.UserDefaults.AsNoTracking().Where(x => x.UserId == id)
            .Select(x => new UserDefaultsDto(x.DefaultCompanyId, x.DefaultBranchId, x.DefaultWarehouseId, x.Language))
            .SingleOrDefaultAsync(cancellationToken) ?? new UserDefaultsDto(null, null, null, "en");

        return new UserDetail(id, userName, email, displayName, isActive, roleIds, companyIds, branches, warehouseIds, defaults);
    }
}
