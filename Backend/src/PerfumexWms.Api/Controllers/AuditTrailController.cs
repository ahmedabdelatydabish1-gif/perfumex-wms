using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/audit-trail"), Authorize(Policy = "FullSession")]
public sealed class AuditTrailController(AppDbContext db, ICurrentUser current) : ControllerBase
{
    /// <summary>Every AI-related record with who prepared it and who confirmed it (tasks20 T152).</summary>
    [HttpGet("ai"), HasPermission("Audit.View")]
    public async Task<IActionResult> AiRecords([FromServices] PerfumexWms.Application.Ai.IAiAuditService ai, [FromQuery] DateTime? fromUtc, [FromQuery] DateTime? toUtc, CancellationToken ct)
    {
        var to = toUtc ?? DateTime.UtcNow;
        return Ok(await ai.ListAsync(fromUtc ?? to.AddDays(-30), to, ct));
    }

    [HttpGet, HasPermission("Audit.View")]
    public async Task<IActionResult> Query([FromQuery] Guid? userId, [FromQuery] string? module, [FromQuery] string? recordId, [FromQuery] DateTime? fromUtc, [FromQuery] DateTime? toUtc, [FromQuery] Guid? companyId, [FromQuery] int page = 1, [FromQuery] int pageSize = 50, CancellationToken ct = default)
    {
        if (page < 1 || pageSize < 1 || pageSize > 200)
            return BadRequest(new
            {
                error = "invalid_page"
            });
        var from = fromUtc ?? DateTime.UtcNow.AddDays(-30);
        var to = toUtc ?? DateTime.UtcNow;
        if (from.Kind != DateTimeKind.Utc || to.Kind != DateTimeKind.Utc || from >= to || to - from > TimeSpan.FromDays(366))
            return BadRequest(new
            {
                error = "invalid_utc_period"
            });
        var effectiveCompanyId = companyId ?? (current.CompanyIds.Count == 1 ? current.CompanyIds.First() : (Guid?)null);
        if (!current.IsSystemContext && (!effectiveCompanyId.HasValue || !current.CompanyIds.Contains(effectiveCompanyId.Value)))
            return Forbid();
        var q = db.AuditTrailEntries.AsNoTracking().Where(x => x.OccurredAtUtc >= from && x.OccurredAtUtc < to);
        if (!current.IsSystemContext)
        {
            var companies = current.CompanyIds.ToArray();
            var branches = current.BranchIds.ToArray();
            var warehouses = current.WarehouseIds.ToArray();
            q = q.Where(x => x.CompanyId.HasValue && companies.Contains(x.CompanyId.Value) && (!x.BranchId.HasValue || branches.Contains(x.BranchId.Value)) && (!x.WarehouseId.HasValue || warehouses.Contains(x.WarehouseId.Value)));
        }
        if (effectiveCompanyId.HasValue)
            q = q.Where(x => x.CompanyId == effectiveCompanyId);
        if (userId.HasValue)
            q = q.Where(x => x.ActorUserId == userId.Value.ToString());
        if (!string.IsNullOrWhiteSpace(module))
            q = q.Where(x => x.Module == module);
        if (!string.IsNullOrWhiteSpace(recordId))
            q = q.Where(x => x.RecordId.Contains(recordId));
        var total = await q.CountAsync(ct);
        var items = await q.OrderByDescending(x => x.OccurredAtUtc).ThenByDescending(x => x.Id).Skip((page - 1) * pageSize).Take(pageSize).Select(x => new { x.Id, x.OccurredAtUtc, x.ActorUserId, x.SessionId, x.IpAddress, x.Module, x.EntityName, x.RecordId, x.Operation, x.OldValuesJson, x.NewValuesJson, x.Reason, x.CompanyId, x.BranchId, x.WarehouseId }).ToListAsync(ct);
        return Ok(new
        {
            items,
            total,
            page,
            pageSize
        });
    }
}
