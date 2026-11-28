using PerfumexWms.Application.Abstractions;
using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;
using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/permissions"), Authorize(Policy = "FullSession")]
public sealed class PermissionsController(AppDbContext db, IPermissionAuthorizer auth) : ControllerBase
{
    [HttpGet, HasPermission("Permission.View")]
    public async Task<IActionResult> List([FromQuery] string? module, CancellationToken ct)
    {
        var q = db.Permissions.AsNoTracking().Where(x => x.IsActive);
        if (!string.IsNullOrWhiteSpace(module))
            q = q.Where(x => x.Module == module);
        return Ok(await q.OrderBy(x => x.Module).ThenBy(x => x.Operation).Select(x => new { x.Id, x.Code, x.Name, x.Module, x.Operation, x.Description, x.IsActive }).ToListAsync(ct));
    }
    [HttpPost, HasPermission("Permission.Create")]
    public async Task<IActionResult> Create([FromBody] PermissionCreateRequest q, CancellationToken ct)
    {
        var module = q.Module.Trim();
        var operation = q.Operation.Trim();
        if (!Regex.IsMatch(module, "^[A-Za-z][A-Za-z0-9_-]{0,59}$") || !Regex.IsMatch(operation, "^[A-Za-z][A-Za-z0-9_-]{0,29}$"))
            return BadRequest(new
            {
                error = "invalid_permission_code"
            });
        var code = $"{module}.{operation}";
        if (await db.Permissions.IgnoreQueryFilters().AnyAsync(x => x.Code == code, ct))
            return Conflict(new
            {
                error = "permission_code_exists"
            });
        var p = new Permission(code, q.Name.Trim(), q.Description, true, module, operation);
        db.Permissions.Add(p);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(List), new
        {
            version = "1.0",
            module
        }, new
        {
            p.Id,
            p.Code,
            p.Name,
            p.Module,
            p.Operation,
            p.Description,
            p.IsActive
        });
    }
    [HttpPut("{id:guid}"), HasPermission("Permission.Edit")]
    public async Task<IActionResult> Update(Guid id, [FromBody] PermissionUpdateRequest q, CancellationToken ct)
    {
        var p = await db.Permissions.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (p is null)
            return NotFound();
        try
        {
            p.UpdateDetails(q.Name, q.Description, q.IsActive);
        }
        catch (ArgumentException) { return BadRequest(new { error = "invalid_permission_details" }); }
        await db.SaveChangesAsync(ct);
        auth.InvalidateAll();
        return NoContent();
    }
    [HttpDelete("{id:guid}"), HasPermission("Permission.Edit")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken ct)
    {
        var p = await db.Permissions.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (p is null)
            return NotFound();
        p.UpdateDetails(p.Name, p.Description, false);
        await db.SaveChangesAsync(ct);
        auth.InvalidateAll();
        return NoContent();
    }
}
public sealed record PermissionCreateRequest([Required, StringLength(100)] string Module, [Required, StringLength(30)] string Operation, [Required, StringLength(200)] string Name, [StringLength(500)] string? Description); public sealed record PermissionUpdateRequest([Required, StringLength(200)] string Name, [StringLength(500)] string? Description, bool IsActive);
