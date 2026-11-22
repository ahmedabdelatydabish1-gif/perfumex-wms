using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/roles")]
[Authorize(Policy = "FullSession")]
public sealed class RolesController(AppDbContext db, IPermissionAuthorizer auth) : ControllerBase
{
    private static readonly string[] ProtectedSystemAdminPermissions =
    [
        "Role.View", "Role.Create", "Role.Edit",
        "User.View", "User.Create", "User.Edit"
    ];

    [HttpGet, HasPermission("Role.View")]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await db.Roles.AsNoTracking()
        .OrderBy(x => x.Code)
        .Select(x => new RoleDto(x.Id, x.Code, x.Name, x.Description, x.IsSystemRole, x.IsSeeded, x.IsActive))
        .ToListAsync(ct));

    [HttpGet("{id:guid}"), HasPermission("Role.View")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var role = await db.Roles.AsNoTracking().Where(x => x.Id == id)
            .Select(x => new
            {
                x.Id, x.Code, x.Name, x.Description, x.IsSystemRole, x.IsSeeded, x.IsActive,
                Permissions = x.Permissions.Where(p => !p.IsDeleted)
                    .Select(p => new PermissionDto(p.PermissionId, p.Permission.Code, p.Permission.Name)).ToList()
            }).SingleOrDefaultAsync(ct);
        return role is null ? NotFound() : Ok(role);
    }

    [HttpPost, HasPermission("Role.Create")]
    public async Task<IActionResult> Create([FromBody] RoleCreateRequest request, CancellationToken ct)
    {
        if (!Regex.IsMatch(request.Code, "^[A-Za-z0-9][A-Za-z0-9_-]{1,49}$"))
            return BadRequest(new { error = "invalid_role_code" });

        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Roles.IgnoreQueryFilters().AnyAsync(x => x.Code == code, ct))
            return Conflict(new { error = "role_code_exists" });

        var role = new Role(code, request.Name.Trim(), request.Description);
        db.Roles.Add(role);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new { id = role.Id, version = "1.0" },
            new RoleDto(role.Id, role.Code, role.Name, role.Description, role.IsSystemRole, role.IsSeeded, role.IsActive));
    }

    [HttpPut("{id:guid}"), HasPermission("Role.Edit")]
    public async Task<IActionResult> Update(Guid id, [FromBody] RoleUpdateRequest request, CancellationToken ct)
    {
        var role = await db.Roles.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (role is null) return NotFound();
        if (IsSystemAdmin(role) && !request.IsActive)
            return Conflict(new { error = "system_admin_role_cannot_be_deactivated" });

        try { role.Update(request.Name, request.Description, request.IsActive); }
        catch (ArgumentException) { return BadRequest(new { error = "invalid_role" }); }

        await db.SaveChangesAsync(ct);
        auth.InvalidateAll();
        return NoContent();
    }

    [HttpDelete("{id:guid}"), HasPermission("Role.Edit")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken ct)
    {
        var role = await db.Roles.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (role is null) return NotFound();
        if (IsSystemAdmin(role))
            return Conflict(new { error = "system_admin_role_cannot_be_deactivated" });

        role.SetActive(false);
        await db.SaveChangesAsync(ct);
        auth.InvalidateAll();
        return NoContent();
    }

    [HttpPut("{id:guid}/permissions"), HasPermission("Role.Edit")]
    public async Task<IActionResult> ReplacePermissions(Guid id, [FromBody] ReplacePermissionsRequest request, CancellationToken ct)
    {
        var role = await db.Roles.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (role is null) return NotFound();
        if (request.PermissionIds is null) return BadRequest(new { error = "permission_ids_required" });
        if (request.PermissionIds.Count > 500) return BadRequest(new { error = "too_many_permissions" });

        var wanted = request.PermissionIds.Distinct().ToHashSet();
        var permissions = await db.Permissions.Where(x => wanted.Contains(x.Id) && x.IsActive)
            .Select(x => new { x.Id, x.Code }).ToListAsync(ct);
        if (permissions.Count != wanted.Count) return BadRequest(new { error = "permission_not_found_or_inactive" });

        if (IsSystemAdmin(role) && ProtectedSystemAdminPermissions.Any(code =>
                !permissions.Any(permission => string.Equals(permission.Code, code, StringComparison.OrdinalIgnoreCase))))
            return Conflict(new { error = "system_admin_core_permissions_required" });
        if (!await CanDelegate(permissions.Select(x => x.Code), ct)) return Forbid();

        var links = await db.RolePermissions.IgnoreQueryFilters().Where(x => x.RoleId == id).ToListAsync(ct);
        foreach (var link in links.Where(x => !x.IsDeleted && !wanted.Contains(x.PermissionId))) link.MarkDeleted();
        foreach (var link in links.Where(x => x.IsDeleted && wanted.Contains(x.PermissionId))) link.Restore();
        var recorded = links.Select(x => x.PermissionId).ToHashSet();
        foreach (var permissionId in wanted.Except(recorded)) db.RolePermissions.Add(new RolePermission(id, permissionId));

        await db.SaveChangesAsync(ct);
        auth.InvalidateAll();
        return NoContent();
    }

    [HttpPost("{id:guid}/users/{userId:guid}"), HasPermission("Role.Edit")]
    public async Task<IActionResult> Assign(Guid id, Guid userId, CancellationToken ct)
    {
        var role = await db.Roles.SingleOrDefaultAsync(x => x.Id == id && x.IsActive, ct);
        var user = await db.Users.SingleOrDefaultAsync(x => x.Id == userId, ct);
        if (role is null || user is null) return NotFound();

        var codes = await db.RolePermissions.Where(x => x.RoleId == id && x.Permission.IsActive)
            .Select(x => x.Permission.Code).ToListAsync(ct);
        if (!await CanDelegate(codes, ct)) return Forbid();

        var link = await db.UserRoles.IgnoreQueryFilters()
            .SingleOrDefaultAsync(x => x.UserId == userId && x.RoleId == id, ct);
        if (link is not null && !link.IsDeleted) return NoContent();
        if (link is not null) link.Restore();
        else db.UserRoles.Add(new UserRole(userId, id));

        await db.SaveChangesAsync(ct);
        auth.Invalidate(userId);
        return NoContent();
    }

    [HttpDelete("{id:guid}/users/{userId:guid}"), HasPermission("Role.Edit")]
    public async Task<IActionResult> Remove(Guid id, Guid userId, CancellationToken ct)
    {
        if (!await db.Users.AnyAsync(x => x.Id == userId, ct)) return NotFound();
        var link = await db.UserRoles.SingleOrDefaultAsync(x => x.UserId == userId && x.RoleId == id, ct);
        if (link is null) return NotFound();

        var codes = await db.RolePermissions.Where(x => x.RoleId == id && x.Permission.IsActive)
            .Select(x => x.Permission.Code).ToListAsync(ct);
        if (!await CanDelegate(codes, ct)) return Forbid();

        link.MarkDeleted();
        await db.SaveChangesAsync(ct);
        auth.Invalidate(userId);
        return NoContent();
    }

    private static bool IsSystemAdmin(Role role) =>
        string.Equals(role.Code, "SYSTEM_ADMIN", StringComparison.OrdinalIgnoreCase);

    private async Task<bool> CanDelegate(IEnumerable<string> codes, CancellationToken ct)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var actor)) return false;

        var actorRoles = await db.UserRoles.AsNoTracking()
            .Where(x => x.UserId == actor && x.Role.IsActive)
            .Select(x => x.Role.Code).ToListAsync(ct);
        if (actorRoles.Contains("SYSTEM_ADMIN", StringComparer.OrdinalIgnoreCase)) return true;

        var held = await db.UserRoles.AsNoTracking()
            .Where(x => x.UserId == actor && x.Role.IsActive)
            .SelectMany(x => x.Role.Permissions)
            .Where(x => x.Permission.IsActive && !x.IsDeleted)
            .Select(x => x.Permission.Code).Distinct().ToListAsync(ct);
        var set = held.ToHashSet(StringComparer.OrdinalIgnoreCase);
        return codes.All(set.Contains);
    }
}

public sealed record RoleDto(Guid Id, string Code, string Name, string? Description, bool IsSystemRole, bool IsSeeded, bool IsActive);
public sealed record PermissionDto(Guid Id, string Code, string Name);
public sealed record RoleCreateRequest([Required, StringLength(50, MinimumLength = 2)] string Code, [Required, StringLength(200, MinimumLength = 2)] string Name, [StringLength(500)] string? Description);
public sealed record RoleUpdateRequest([Required, StringLength(200, MinimumLength = 2)] string Name, [StringLength(500)] string? Description, bool IsActive);
public sealed record ReplacePermissionsRequest([Required, MaxLength(500)] IReadOnlyList<Guid> PermissionIds);
