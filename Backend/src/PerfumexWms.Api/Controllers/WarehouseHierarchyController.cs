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
[Route("api/v{version:apiVersion}/warehouse-hierarchy")]
[Authorize(Policy = "FullSession")]
public sealed class WarehouseHierarchyController(AppDbContext db) : ControllerBase
{
    // --- Zones ---
    [HttpGet("zones")]
    public async Task<ActionResult<List<ZoneDto>>> ListZones([FromQuery] Guid warehouseId, CancellationToken ct)
    {
        var list = await db.Zones.AsNoTracking().Where(z => z.WarehouseId == warehouseId)
            .OrderBy(z => z.Code)
            .Select(z => new ZoneDto(z.Id, z.WarehouseId, z.Code, z.Name, z.Type, z.TemperatureZone, z.Description, z.IsActive))
            .ToListAsync(ct);
        return Ok(list);
    }

    [HasPermission("Warehouse.Edit")]
    [HttpPost("zones")]
    public async Task<ActionResult<ZoneDto>> CreateZone([FromBody] ZoneRequest req, CancellationToken ct)
    {
        if (await db.Zones.AnyAsync(z => z.WarehouseId == req.WarehouseId && z.Code == req.Code, ct))
            return Conflict(new { error = $"Zone code '{req.Code}' already exists in warehouse." });

        var zone = new Zone(req.WarehouseId, req.Code, req.Name, req.Type, req.TemperatureZone, req.Description, req.IsActive);
        db.Zones.Add(zone);
        await db.SaveChangesAsync(ct);
        return Ok(new ZoneDto(zone.Id, zone.WarehouseId, zone.Code, zone.Name, zone.Type, zone.TemperatureZone, zone.Description, zone.IsActive));
    }

    // --- Aisles ---
    [HttpGet("aisles")]
    public async Task<ActionResult<List<AisleDto>>> ListAisles([FromQuery] Guid zoneId, CancellationToken ct)
    {
        var list = await db.Aisles.AsNoTracking().Where(a => a.ZoneId == zoneId)
            .OrderBy(a => a.Code)
            .Select(a => new AisleDto(a.Id, a.ZoneId, a.Code, a.Name, a.Direction, a.IsActive))
            .ToListAsync(ct);
        return Ok(list);
    }

    [HasPermission("Warehouse.Edit")]
    [HttpPost("aisles")]
    public async Task<ActionResult<AisleDto>> CreateAisle([FromBody] AisleRequest req, CancellationToken ct)
    {
        if (await db.Aisles.AnyAsync(a => a.ZoneId == req.ZoneId && a.Code == req.Code, ct))
            return Conflict(new { error = $"Aisle code '{req.Code}' already exists in zone." });

        var aisle = new Aisle(req.ZoneId, req.Code, req.Name, req.Direction, req.IsActive);
        db.Aisles.Add(aisle);
        await db.SaveChangesAsync(ct);
        return Ok(new AisleDto(aisle.Id, aisle.ZoneId, aisle.Code, aisle.Name, aisle.Direction, aisle.IsActive));
    }

    // --- Racks ---
    [HttpGet("racks")]
    public async Task<ActionResult<List<RackDto>>> ListRacks([FromQuery] Guid aisleId, CancellationToken ct)
    {
        var list = await db.Racks.AsNoTracking().Where(r => r.AisleId == aisleId)
            .OrderBy(r => r.Code)
            .Select(r => new RackDto(r.Id, r.AisleId, r.Code, r.Name, r.MaxWeight, r.IsActive))
            .ToListAsync(ct);
        return Ok(list);
    }

    [HasPermission("Warehouse.Edit")]
    [HttpPost("racks")]
    public async Task<ActionResult<RackDto>> CreateRack([FromBody] RackRequest req, CancellationToken ct)
    {
        if (await db.Racks.AnyAsync(r => r.AisleId == req.AisleId && r.Code == req.Code, ct))
            return Conflict(new { error = $"Rack code '{req.Code}' already exists in aisle." });

        var rack = new Rack(req.AisleId, req.Code, req.Name, req.MaxWeight, req.IsActive);
        db.Racks.Add(rack);
        await db.SaveChangesAsync(ct);
        return Ok(new RackDto(rack.Id, rack.AisleId, rack.Code, rack.Name, rack.MaxWeight, rack.IsActive));
    }

    // --- Shelves ---
    [HttpGet("shelves")]
    public async Task<ActionResult<List<ShelfDto>>> ListShelves([FromQuery] Guid rackId, CancellationToken ct)
    {
        var list = await db.Shelves.AsNoTracking().Where(s => s.RackId == rackId)
            .OrderBy(s => s.LevelNumber)
            .Select(s => new ShelfDto(s.Id, s.RackId, s.Code, s.LevelNumber, s.MaxWeight, s.IsActive))
            .ToListAsync(ct);
        return Ok(list);
    }

    [HasPermission("Warehouse.Edit")]
    [HttpPost("shelves")]
    public async Task<ActionResult<ShelfDto>> CreateShelf([FromBody] ShelfRequest req, CancellationToken ct)
    {
        if (await db.Shelves.AnyAsync(s => s.RackId == req.RackId && s.Code == req.Code, ct))
            return Conflict(new { error = $"Shelf code '{req.Code}' already exists in rack." });

        var shelf = new Shelf(req.RackId, req.Code, req.LevelNumber, req.MaxWeight, req.IsActive);
        db.Shelves.Add(shelf);
        await db.SaveChangesAsync(ct);
        return Ok(new ShelfDto(shelf.Id, shelf.RackId, shelf.Code, shelf.LevelNumber, shelf.MaxWeight, shelf.IsActive));
    }

    // --- Bins ---
    [HttpGet("bins")]
    public async Task<ActionResult<List<BinDto>>> ListBins([FromQuery] Guid shelfId, CancellationToken ct)
    {
        var list = await db.Bins.AsNoTracking().Where(b => b.ShelfId == shelfId)
            .OrderBy(b => b.Position)
            .Select(b => new BinDto(b.Id, b.ShelfId, b.Code, b.Position, b.MaxWeight, b.IsActive))
            .ToListAsync(ct);
        return Ok(list);
    }

    [HasPermission("Warehouse.Edit")]
    [HttpPost("bins")]
    public async Task<ActionResult<BinDto>> CreateBin([FromBody] BinRequest req, CancellationToken ct)
    {
        if (await db.Bins.AnyAsync(b => b.ShelfId == req.ShelfId && b.Code == req.Code, ct))
            return Conflict(new { error = $"Bin code '{req.Code}' already exists in shelf." });

        var bin = new Bin(req.ShelfId, req.Code, req.Position, req.MaxWeight, req.IsActive);
        db.Bins.Add(bin);
        await db.SaveChangesAsync(ct);
        return Ok(new BinDto(bin.Id, bin.ShelfId, bin.Code, bin.Position, bin.MaxWeight, bin.IsActive));
    }
}
