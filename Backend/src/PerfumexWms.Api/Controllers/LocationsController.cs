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
[HasPermission("Location.View")]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/locations")]
[Authorize(Policy = "FullSession")]
public sealed class LocationsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<object>> List(
        [FromQuery] Guid? warehouseId,
        [FromQuery] Guid? zoneId,
        [FromQuery] Guid? aisleId,
        [FromQuery] string? storageType,
        [FromQuery] string? status,
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        CancellationToken ct = default)
    {
        var q = db.Locations.AsNoTracking()
            .Include(l => l.Warehouse)
            .Include(l => l.Zone)
            .Include(l => l.Aisle)
            .Include(l => l.Rack)
            .Include(l => l.Shelf)
            .Include(l => l.Bin)
            .AsQueryable();

        if (warehouseId.HasValue) q = q.Where(l => l.WarehouseId == warehouseId.Value);
        if (zoneId.HasValue) q = q.Where(l => l.ZoneId == zoneId.Value);
        if (aisleId.HasValue) q = q.Where(l => l.AisleId == aisleId.Value);
        if (!string.IsNullOrWhiteSpace(storageType)) q = q.Where(l => l.StorageType == storageType);
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(l => l.Status == status);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            q = q.Where(l => l.Code.Contains(term) || l.Name.Contains(term) || l.Barcode.Contains(term));
        }

        var total = await q.CountAsync(ct);
        var items = await q.OrderBy(l => l.Code)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(l => new LocationDto(
                l.Id,
                l.WarehouseId,
                l.Warehouse != null ? l.Warehouse.Name : "",
                l.ZoneId,
                l.Zone != null ? l.Zone.Name : null,
                l.AisleId,
                l.Aisle != null ? l.Aisle.Code : null,
                l.RackId,
                l.Rack != null ? l.Rack.Code : null,
                l.ShelfId,
                l.Shelf != null ? l.Shelf.Code : null,
                l.BinId,
                l.Bin != null ? l.Bin.Code : null,
                l.Code,
                l.Name,
                l.Barcode,
                l.StorageType,
                l.Capacity,
                l.MaxWeight,
                l.UsedCapacity,
                l.UsedWeight,
                l.OccupancyPercent,
                l.MinTemperature,
                l.MaxTemperature,
                l.MinHumidity,
                l.MaxHumidity,
                l.HazardClass,
                l.RequiresLightProtection,
                l.Status,
                l.IsActive
            ))
            .ToListAsync(ct);

        return Ok(new { total, page, pageSize, items });
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<LocationDto>> GetById(Guid id, CancellationToken ct)
    {
        var l = await db.Locations.AsNoTracking()
            .Include(x => x.Warehouse)
            .Include(x => x.Zone)
            .Include(x => x.Aisle)
            .Include(x => x.Rack)
            .Include(x => x.Shelf)
            .Include(x => x.Bin)
            .FirstOrDefaultAsync(x => x.Id == id, ct);

        if (l == null) return NotFound();

        return Ok(new LocationDto(
            l.Id, l.WarehouseId, l.Warehouse?.Name ?? "", l.ZoneId, l.Zone?.Name,
            l.AisleId, l.Aisle?.Code, l.RackId, l.Rack?.Code, l.ShelfId, l.Shelf?.Code,
            l.BinId, l.Bin?.Code, l.Code, l.Name, l.Barcode, l.StorageType,
            l.Capacity, l.MaxWeight, l.UsedCapacity, l.UsedWeight, l.OccupancyPercent,
            l.MinTemperature, l.MaxTemperature, l.MinHumidity, l.MaxHumidity,
            l.HazardClass, l.RequiresLightProtection, l.Status, l.IsActive
        ));
    }

    [HasPermission("Location.Edit")]
    [HttpPost]
    public async Task<ActionResult<LocationDto>> Create([FromBody] CreateLocationRequest req, CancellationToken ct)
    {
        if (await db.Locations.AnyAsync(l => l.WarehouseId == req.WarehouseId && l.Code == req.Code, ct))
            return Conflict(new { error = $"Location code '{req.Code}' already exists in warehouse." });

        var loc = new Location(
            req.WarehouseId, req.Code, req.Name, req.StorageType,
            req.ZoneId, req.AisleId, req.RackId, req.ShelfId, req.BinId,
            req.Capacity, req.MaxWeight, req.MinTemperature, req.MaxTemperature,
            req.MinHumidity, req.MaxHumidity, req.HazardClass, req.RequiresLightProtection, req.IsActive
        );

        db.Locations.Add(loc);

        // Auto create primary barcode
        var barcode = new LocationBarcode(loc.Id, loc.Barcode, "SystemAuto");
        db.LocationBarcodes.Add(barcode);

        await db.SaveChangesAsync(ct);
        return Ok(await GetById(loc.Id, ct));
    }

    [HasPermission("Location.Edit")]
    [HttpPost("bulk-preview")]
    public ActionResult<List<BulkLocationPreviewItem>> PreviewBulk([FromBody] BulkLocationGeneratorRequest req)
    {
        var preview = new List<BulkLocationPreviewItem>();
        for (int a = req.AisleStart; a <= req.AisleEnd; a++)
        {
            var aisleCode = $"{req.AislePrefix}-{a:D2}";
            for (int r = 1; r <= req.RacksPerAisle; r++)
            {
                var rackCode = $"R{r:D2}";
                for (int s = 1; s <= req.ShelvesPerRack; s++)
                {
                    var shelfCode = $"L{s:D2}";
                    for (int b = 1; b <= req.BinsPerShelf; b++)
                    {
                        var binCode = $"B{b:D2}";
                        var fullCode = $"{aisleCode}-{rackCode}-{shelfCode}-{binCode}";
                        preview.Add(new BulkLocationPreviewItem(
                            fullCode,
                            $"LOC-{fullCode}",
                            aisleCode,
                            rackCode,
                            shelfCode,
                            binCode,
                            req.StorageType,
                            req.DefaultCapacity,
                            req.DefaultMaxWeight
                        ));
                    }
                }
            }
        }
        return Ok(preview);
    }

    [HasPermission("Location.Edit")]
    [HttpPost("bulk-generate")]
    public async Task<ActionResult<object>> GenerateBulk([FromBody] BulkLocationGeneratorRequest req, CancellationToken ct)
    {
        int createdCount = 0;
        for (int a = req.AisleStart; a <= req.AisleEnd; a++)
        {
            var aisleCode = $"{req.AislePrefix}-{a:D2}";
            var aisle = await db.Aisles.FirstOrDefaultAsync(x => x.ZoneId == req.ZoneId && x.Code == aisleCode, ct);
            if (aisle == null)
            {
                aisle = new Aisle(req.ZoneId, aisleCode, $"Aisle {aisleCode}");
                db.Aisles.Add(aisle);
                await db.SaveChangesAsync(ct);
            }

            for (int r = 1; r <= req.RacksPerAisle; r++)
            {
                var rackCode = $"R{r:D2}";
                var rack = await db.Racks.FirstOrDefaultAsync(x => x.AisleId == aisle.Id && x.Code == rackCode, ct);
                if (rack == null)
                {
                    rack = new Rack(aisle.Id, rackCode, $"Rack {rackCode}", req.DefaultMaxWeight * 10);
                    db.Racks.Add(rack);
                    await db.SaveChangesAsync(ct);
                }

                for (int s = 1; s <= req.ShelvesPerRack; s++)
                {
                    var shelfCode = $"L{s:D2}";
                    var shelf = await db.Shelves.FirstOrDefaultAsync(x => x.RackId == rack.Id && x.Code == shelfCode, ct);
                    if (shelf == null)
                    {
                        shelf = new Shelf(rack.Id, shelfCode, s, req.DefaultMaxWeight * 2);
                        db.Shelves.Add(shelf);
                        await db.SaveChangesAsync(ct);
                    }

                    for (int b = 1; b <= req.BinsPerShelf; b++)
                    {
                        var binCode = $"B{b:D2}";
                        var bin = await db.Bins.FirstOrDefaultAsync(x => x.ShelfId == shelf.Id && x.Code == binCode, ct);
                        if (bin == null)
                        {
                            bin = new Bin(shelf.Id, binCode, b, req.DefaultMaxWeight);
                            db.Bins.Add(bin);
                            await db.SaveChangesAsync(ct);
                        }

                        var fullCode = $"{aisleCode}-{rackCode}-{shelfCode}-{binCode}";
                        if (!await db.Locations.AnyAsync(x => x.WarehouseId == req.WarehouseId && x.Code == fullCode, ct))
                        {
                            var loc = new Location(
                                req.WarehouseId, fullCode, $"Location {fullCode}", req.StorageType,
                                req.ZoneId, aisle.Id, rack.Id, shelf.Id, bin.Id,
                                req.DefaultCapacity, req.DefaultMaxWeight
                            );
                            db.Locations.Add(loc);
                            db.LocationBarcodes.Add(new LocationBarcode(loc.Id, loc.Barcode, "SystemAuto"));
                            createdCount++;
                        }
                    }
                }
            }
        }

        await db.SaveChangesAsync(ct);
        return Ok(new { success = true, createdLocations = createdCount });
    }

    [HasPermission("Location.Edit")]
    [HttpPost("{id:guid}/print-barcode")]
    public async Task<ActionResult<object>> PrintLocationBarcode(Guid id, CancellationToken ct)
    {
        var loc = await db.Locations.FirstOrDefaultAsync(l => l.Id == id, ct);
        if (loc == null) return NotFound();

        var zpl = $"^XA^FO50,50^ADN,36,20^FD{loc.Code}^FS^FO50,100^BCN,100,Y,N,N^FD{loc.Barcode}^FS^XZ";
        return Ok(new { locationId = loc.Id, code = loc.Code, barcode = loc.Barcode, zpl });
    }
}
