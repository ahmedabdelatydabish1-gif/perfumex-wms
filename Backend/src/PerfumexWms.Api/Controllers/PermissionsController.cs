using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Infrastructure.Persistence;
using PerfumexWms.Infrastructure.Identity;
namespace PerfumexWms.Api.Controllers;
[ApiController,ApiVersion("1.0"),Route("api/v{version:apiVersion}/permissions"),Authorize(Policy="FullSession")]
public sealed class PermissionsController(AppDbContext db):ControllerBase
{
    [HttpGet]
    [HasPermission("Permission.View")]
    public async Task<IActionResult> List([FromQuery]string? module,CancellationToken cancellationToken)
    {
        var query=db.Permissions.AsNoTracking().Where(x=>x.IsActive);
        if(!string.IsNullOrWhiteSpace(module))query=query.Where(x=>x.Module==module);
        var rows=await query.OrderBy(x=>x.Module).ThenBy(x=>x.Operation).Select(x=>new{x.Id,x.Code,x.Name,x.Module,x.Operation,x.Description}).ToListAsync(cancellationToken);
        return Ok(rows);
    }
}
