using PerfumexWms.Infrastructure.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Warehouses;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Equipment.View")]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/equipment")]
[Authorize(Policy = "FullSession")]
public sealed class EquipmentController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<EquipmentDto>>> List([FromQuery] Guid? warehouseId, CancellationToken ct)
    {
        var q = db.WarehouseEquipment.AsNoTracking()
            .Include(e => e.Warehouse)
            .Include(e => e.MaintenanceRecords)
            .AsQueryable();

        if (warehouseId.HasValue) q = q.Where(e => e.WarehouseId == warehouseId.Value);

        var list = await q.OrderBy(e => e.Code).ToListAsync(ct);
        var res = list.Select(e => new EquipmentDto(
            e.Id,
            e.WarehouseId,
            e.Warehouse?.Name ?? "Warehouse",
            e.Code,
            e.Name,
            e.Type,
            e.Status,
            e.NextMaintenanceAt,
            e.MaintenanceRecords.OrderByDescending(m => m.PerformedAt).Select(m => new EquipmentMaintenanceRecordDto(
                m.Id, m.EquipmentId, m.RecordType, m.Description, m.PerformedAt, m.NextMaintenanceAt
            )).ToList()
        )).ToList();

        return Ok(res);
    }

    [HasPermission("Equipment.Edit")]
    [HttpPost]
    public async Task<ActionResult<EquipmentDto>> Create([FromBody] CreateEquipmentRequest req, CancellationToken ct)
    {
        if (await db.WarehouseEquipment.AnyAsync(e => e.WarehouseId == req.WarehouseId && e.Code == req.Code, ct))
            return Conflict(new { error = $"Equipment code '{req.Code}' already exists." });

        var eq = new WarehouseEquipment(req.WarehouseId, req.Code, req.Name, req.Type, req.NextMaintenanceAt);
        db.WarehouseEquipment.Add(eq);
        await db.SaveChangesAsync(ct);

        return Ok(new EquipmentDto(eq.Id, eq.WarehouseId, "Warehouse", eq.Code, eq.Name, eq.Type, eq.Status, eq.NextMaintenanceAt, new List<EquipmentMaintenanceRecordDto>()));
    }

    [HasPermission("Equipment.Edit")]
    [HttpPost("{id:guid}/fault")]
    public async Task<ActionResult<object>> LogFault(Guid id, [FromBody] LogEquipmentFaultRequest req, CancellationToken ct)
    {
        var eq = await db.WarehouseEquipment.Include(e => e.MaintenanceRecords).FirstOrDefaultAsync(e => e.Id == id, ct);
        if (eq == null) return NotFound();

        eq.LogFault(req.Description);
        await db.SaveChangesAsync(ct);
        return Ok(new { success = true, equipmentId = id, status = eq.Status });
    }
}
