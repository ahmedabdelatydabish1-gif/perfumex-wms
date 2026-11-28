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
[HasPermission("Warehouse.View")]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/warehouse-map")]
[Authorize(Policy = "FullSession")]
public sealed class WarehouseMapController(AppDbContext db) : ControllerBase
{
    [HttpGet("{warehouseId:guid}/heatmap")]
    public async Task<ActionResult<List<ZoneMapDto>>> GetWarehouseMap(Guid warehouseId, CancellationToken ct)
    {
        var zones = await db.Zones.AsNoTracking().Where(z => z.WarehouseId == warehouseId).ToListAsync(ct);
        var locs = await db.Locations.AsNoTracking().Where(l => l.WarehouseId == warehouseId).ToListAsync(ct);

        var result = new List<ZoneMapDto>();
        int xCoord = 0;
        foreach (var z in zones)
        {
            var zoneLocs = locs.Where(l => l.ZoneId == z.Id).ToList();
            int yCoord = 0;
            var nodes = zoneLocs.Select(l =>
            {
                yCoord++;
                return new WarehouseMapNode(
                    l.Id,
                    l.Code,
                    l.Barcode,
                    l.StorageType,
                    l.Status,
                    l.OccupancyPercent,
                    l.UsedCapacity,
                    l.Capacity ?? 100m,
                    l.Status == "Available" ? 0 : 2,
                    DateTime.UtcNow,
                    xCoord,
                    yCoord
                );
            }).ToList();

            xCoord++;
            result.Add(new ZoneMapDto(z.Id, z.Code, z.Name, z.Type, nodes));
        }

        return Ok(result);
    }
}
