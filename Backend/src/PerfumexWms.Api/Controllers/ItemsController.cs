using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Application.Paging;
using PerfumexWms.Application.Validation;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/items"), Authorize(Policy = "FullSession")]
public sealed class ItemsController(AppDbContext db, ICurrentUser currentUser) : ControllerBase
{
    [HttpGet, HasPermission("Item.View")]
    public async Task<ActionResult<PagedResult<ItemDto>>> List([FromQuery] string? search, [FromQuery] Guid? brandId, [FromQuery] Guid? categoryId, [FromQuery] string? status, [FromQuery] Guid? trackingMethodId, [FromQuery] Guid? productTypeId, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken ct)
    {
        var p = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 20, 1, 100);
        var q = db.Items.AsNoTracking().AsQueryable();
        if (brandId.HasValue)
            q = q.Where(x => x.BrandId == brandId);
        if (categoryId.HasValue)
            q = q.Where(x => x.CategoryId == categoryId);
        if (!string.IsNullOrWhiteSpace(status))
            q = q.Where(x => x.Status == status);
        if (trackingMethodId.HasValue)
            q = q.Where(x => x.TrackingMethodId == trackingMethodId);
        if (productTypeId.HasValue)
            q = q.Where(x => x.ProductTypeId == productTypeId);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            q = q.Where(x => x.Sku.Contains(s) || (x.NameEn != null && x.NameEn.Contains(s)) || (x.NameAr != null && x.NameAr.Contains(s)) || (x.Barcode != null && x.Barcode.Contains(s)) || (x.Brand != null && x.Brand.Name.Contains(s)));
        }
        var total = await q.CountAsync(ct);
        var entities = await q.Include(x => x.Category).Include(x => x.Brand).Include(x => x.Manufacturer).Include(x => x.ProductType).Include(x => x.BaseUom).Include(x => x.TrackingMethod).OrderBy(x => x.Sku).Skip((p - 1) * size).Take(size).ToListAsync(ct);
        return Ok(new PagedResult<ItemDto>(entities.Select(ToDto).ToList(), total, p, size));
    }
    [HttpGet("{id:guid}"), HasPermission("Item.View")]
    public async Task<ActionResult<ItemDto>> Get(Guid id, CancellationToken ct)
    {
        var x = await db.Items.Include(i => i.Category).Include(i => i.Brand).Include(i => i.Manufacturer).Include(i => i.ProductType).Include(i => i.BaseUom).Include(i => i.TrackingMethod).SingleOrDefaultAsync(i => i.Id == id, ct);
        return x is null ? NotFound() : Ok(ToDto(x));
    }
    [HttpPost, HasPermission("Item.Create")]
    public async Task<ActionResult<ItemDto>> Create(CreateItemRequest r, CancellationToken ct)
    {
        if (await db.Items.AnyAsync(x => x.Sku == r.Sku.Trim().ToUpper(), ct))
            throw BusinessRuleErrors.SkuExists();

        var categoryId = r.CategoryId;
        if (categoryId == Guid.Empty || categoryId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6") || !await db.ItemCategories.AnyAsync(x => x.Id == categoryId && x.IsActive, ct))
        {
            var fallback = await db.ItemCategories.Where(x => x.IsActive).Select(x => x.Id).FirstOrDefaultAsync(ct);
            if (fallback != Guid.Empty)
                categoryId = fallback;
        }

        var baseUomId = r.BaseUomId;
        if (baseUomId == Guid.Empty || baseUomId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6") || !await db.Uoms.AnyAsync(x => x.Id == baseUomId && x.IsActive, ct))
        {
            var fallback = await db.Uoms.Where(x => x.IsActive).OrderBy(x => x.Code == "PCS" ? 0 : (x.Code == "BTL" ? 1 : 2)).Select(x => x.Id).FirstOrDefaultAsync(ct);
            if (fallback != Guid.Empty)
                baseUomId = fallback;
        }

        var productTypeId = r.ProductTypeId;
        if (productTypeId == Guid.Empty || productTypeId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6") || !await db.ProductTypes.AnyAsync(x => x.Id == productTypeId && x.IsActive, ct))
        {
            var fallback = await db.ProductTypes.Where(x => x.IsActive).OrderBy(x => x.Code == "PERFUME" ? 0 : 1).Select(x => x.Id).FirstOrDefaultAsync(ct);
            if (fallback != Guid.Empty)
                productTypeId = fallback;
        }

        var trackingMethodId = r.TrackingMethodId;
        if (trackingMethodId == Guid.Empty || trackingMethodId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6") || !await db.TrackingMethods.AnyAsync(x => x.Id == trackingMethodId && x.IsActive, ct))
        {
            var fallback = await db.TrackingMethods.Where(x => x.IsActive).OrderBy(x => x.Code == "BATCH_EXPIRY" ? 0 : (x.Code == "NORMAL" ? 1 : 2)).Select(x => x.Id).FirstOrDefaultAsync(ct);
            if (fallback != Guid.Empty)
                trackingMethodId = fallback;
        }

        var brandId = (r.BrandId == Guid.Empty || r.BrandId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6")) ? null : r.BrandId;
        var manufacturerId = (r.ManufacturerId == Guid.Empty || r.ManufacturerId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6")) ? null : r.ManufacturerId;

        if (brandId.HasValue && !await db.Brands.AnyAsync(x => x.Id == brandId.Value && x.IsActive, ct))
            brandId = null;

        if (manufacturerId.HasValue && !await db.Manufacturers.AnyAsync(x => x.Id == manufacturerId.Value && x.IsActive, ct))
            manufacturerId = null;

        if (!await ReferencesValid(categoryId, brandId, manufacturerId, productTypeId, baseUomId, trackingMethodId, ct))
            return BadRequest(new
            {
                error = "Invalid or inactive reference data."
            });
        if (!await TrackingValid(trackingMethodId, r.Barcode, ct))
            return BadRequest(new
            {
                error = "Tracking method requires missing batch, expiry or serial settings."
            });
        var x = new Item(r.Sku, r.NameEn, r.NameAr, r.Description, categoryId, brandId, manufacturerId, productTypeId, baseUomId, trackingMethodId, r.WeightKg, r.LengthCm, r.WidthCm, r.HeightCm, r.TemperatureMin, r.TemperatureMax, r.HumidityMin, r.HumidityMax, r.StorageType, r.MinStock, r.MaxStock, r.ReorderPoint, r.SafetyStock, "Active", r.Barcode, r.Size, r.Concentration, r.IsDraft);
        db.Items.Add(x);
        await db.SaveChangesAsync(ct);
        var saved = await db.Items.Include(i => i.Category).Include(i => i.Brand).Include(i => i.Manufacturer).Include(i => i.ProductType).Include(i => i.BaseUom).Include(i => i.TrackingMethod).SingleAsync(i => i.Id == x.Id, ct);
        return CreatedAtAction(nameof(Get), new
        {
            id = x.Id,
            version = "1.0"
        }, ToDto(saved));
    }
    [HttpPut("{id:guid}"), HasPermission("Item.Edit")]
    public async Task<ActionResult<ItemDto>> Update(Guid id, UpdateItemRequest r, CancellationToken ct)
    {
        var x = await db.Items.SingleOrDefaultAsync(i => i.Id == id, ct);
        if (x is null)
            return NotFound();

        var categoryId = r.CategoryId;
        if (categoryId == Guid.Empty || categoryId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6") || !await db.ItemCategories.AnyAsync(c => c.Id == categoryId && c.IsActive, ct))
            categoryId = x.CategoryId;

        var baseUomId = r.BaseUomId;
        if (baseUomId == Guid.Empty || baseUomId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6") || !await db.Uoms.AnyAsync(u => u.Id == baseUomId && u.IsActive, ct))
            baseUomId = x.BaseUomId;

        var productTypeId = r.ProductTypeId;
        if (productTypeId == Guid.Empty || productTypeId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6") || !await db.ProductTypes.AnyAsync(pt => pt.Id == productTypeId && pt.IsActive, ct))
            productTypeId = x.ProductTypeId;

        var trackingMethodId = r.TrackingMethodId;
        if (trackingMethodId == Guid.Empty || trackingMethodId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6") || !await db.TrackingMethods.AnyAsync(tm => tm.Id == trackingMethodId && tm.IsActive, ct))
            trackingMethodId = x.TrackingMethodId;

        var brandId = (r.BrandId == Guid.Empty || r.BrandId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6")) ? null : r.BrandId;
        var manufacturerId = (r.ManufacturerId == Guid.Empty || r.ManufacturerId == Guid.Parse("3fa85f64-5717-4562-b3fc-2c963f66afa6")) ? null : r.ManufacturerId;

        if (brandId.HasValue && !await db.Brands.AnyAsync(b => b.Id == brandId.Value && b.IsActive, ct))
            brandId = null;

        if (manufacturerId.HasValue && !await db.Manufacturers.AnyAsync(m => m.Id == manufacturerId.Value && m.IsActive, ct))
            manufacturerId = null;

        if (!await ReferencesValid(categoryId, brandId, manufacturerId, productTypeId, baseUomId, trackingMethodId, ct))
            return BadRequest(new
            {
                error = "Invalid or inactive reference data."
            });
        if (!await TrackingValid(trackingMethodId, r.Barcode, ct))
            return BadRequest(new
            {
                error = "Tracking method requires missing batch, expiry or serial settings."
            });
        if (await db.Items.AnyAsync(i => i.Id != id && i.Sku == x.Sku, ct))
            throw BusinessRuleErrors.SkuExists();
        x.Update(r.NameEn, r.NameAr, r.Description, categoryId, brandId, manufacturerId, productTypeId, baseUomId, trackingMethodId, r.WeightKg, r.LengthCm, r.WidthCm, r.HeightCm, r.TemperatureMin, r.TemperatureMax, r.HumidityMin, r.HumidityMax, r.StorageType, r.MinStock, r.MaxStock, r.ReorderPoint, r.SafetyStock, r.Barcode, r.Size, r.Concentration, r.IsDraft);
        await db.SaveChangesAsync(ct);
        var saved = await db.Items.Include(i => i.Category).Include(i => i.Brand).Include(i => i.Manufacturer).Include(i => i.ProductType).Include(i => i.BaseUom).Include(i => i.TrackingMethod).SingleAsync(i => i.Id == id, ct);
        return Ok(ToDto(saved));
    }
    [HttpDelete("{id:guid}"), HasPermission("Item.Edit")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var x = await db.Items.SingleOrDefaultAsync(i => i.Id == id, ct);
        if (x is null)
            return NotFound();
        x.Deactivate("Deactivated; deletion is disabled to preserve inventory history.", currentUser.UserId);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }
    [HttpPatch("{id:guid}/status"), HasPermission("Item.Edit")]
    public async Task<IActionResult> Status(Guid id, ItemStatusRequest r, CancellationToken ct)
    {
        var x = await db.Items.SingleOrDefaultAsync(i => i.Id == id, ct);
        if (x is null)
            return NotFound();
        x.ChangeStatus(r.Status, r.Reason, currentUser.UserId);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }
    [HttpGet("{id:guid}/history"), HasPermission("Item.View")]
    public async Task<IActionResult> History(Guid id, CancellationToken ct) => Ok(await db.ItemStatusHistories.AsNoTracking().Where(h => h.ItemId == id).OrderByDescending(h => h.ChangedAt).Select(h => new ItemStatusHistoryDto(h.Id, h.OldStatus, h.NewStatus, h.Reason, h.ChangedByUser, h.ChangedAt)).ToListAsync(ct));
    [HttpPost("bulk-status"), HasPermission("Item.Edit")]
    public async Task<IActionResult> BulkStatus([FromBody] Guid[] ids, [FromQuery] string status, [FromQuery] string? reason, CancellationToken ct)
    {
        var items = await db.Items.Where(i => ids.Contains(i.Id)).ToListAsync(ct);
        foreach (var i in items)
            i.ChangeStatus(status, reason, currentUser.UserId);
        await db.SaveChangesAsync(ct);
        return Ok(new
        {
            updated = items.Count
        });
    }
    [HttpPost("{id:guid}/publish"), HasPermission("Item.Edit")]
    public async Task<IActionResult> Publish(Guid id, CancellationToken ct)
    {
        var i = await db.Items.SingleOrDefaultAsync(i => i.Id == id, ct);
        if (i is null)
            return NotFound();
        i.Publish();
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpGet("{id:guid}/variants"), HasPermission("Item.View")]
    public async Task<IActionResult> Variants(Guid id, CancellationToken ct) => Ok(await db.ProductVariants.AsNoTracking().Where(v => v.ItemId == id).Select(v => new VariantDto(v.Id, v.ItemId, v.VariantSku, v.Size, v.Concentration, v.Gender, v.PackagingType, v.Barcode, v.WeightKg, v.LengthCm, v.WidthCm, v.HeightCm, v.Status)).ToListAsync(ct));
    [HttpPost("{id:guid}/variants"), HasPermission("Item.Create")]
    public async Task<IActionResult> CreateVariant(Guid id, CreateVariantRequest r, CancellationToken ct)
    {
        if (!await db.Items.AnyAsync(i => i.Id == id, ct))
            return NotFound();
        if (await db.ProductVariants.AnyAsync(v => v.VariantSku == r.VariantSku.Trim().ToUpper(), ct))
            return Conflict(new
            {
                error = "Variant SKU already exists."
            });
        var v = new ProductVariant(id, r.VariantSku, r.Size, r.Concentration, r.Gender, r.PackagingType, r.Barcode, r.WeightKg, r.LengthCm, r.WidthCm, r.HeightCm);
        db.ProductVariants.Add(v);
        await db.SaveChangesAsync(ct);
        return Ok(new VariantDto(v.Id, v.ItemId, v.VariantSku, v.Size, v.Concentration, v.Gender, v.PackagingType, v.Barcode, v.WeightKg, v.LengthCm, v.WidthCm, v.HeightCm, v.Status));
    }
    [HttpPut("variants/{variantId:guid}"), HasPermission("Item.Edit")]
    public async Task<IActionResult> UpdateVariant(Guid variantId, UpdateVariantRequest r, CancellationToken ct)
    {
        var v = await db.ProductVariants.SingleOrDefaultAsync(x => x.Id == variantId, ct);
        if (v is null)
            return NotFound();
        v.Update(r.Size, r.Concentration, r.Gender, r.PackagingType, r.Barcode, r.WeightKg, r.LengthCm, r.WidthCm, r.HeightCm, r.Status);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpGet("{id:guid}/fragrance"), HasPermission("Item.View")]
    public async Task<IActionResult> Fragrance(Guid id, CancellationToken ct) => Ok(await db.FragranceAttributes.AsNoTracking().Where(x => x.ItemId == id).Select(x => new FragranceAttributeDto(x.Id, x.ItemId, x.Family, x.TopNotes, x.MiddleNotes, x.BaseNotes, x.Season, x.Occasion, x.Description)).SingleOrDefaultAsync(ct));
    [HttpPut("{id:guid}/fragrance"), HasPermission("Item.Edit")]
    public async Task<IActionResult> SetFragrance(Guid id, FragranceAttributeRequest r, CancellationToken ct)
    {
        if (!await db.Items.AnyAsync(i => i.Id == id, ct))
            return NotFound();
        var x = await db.FragranceAttributes.SingleOrDefaultAsync(a => a.ItemId == id, ct);
        if (x is null)
        {
            x = new FragranceAttribute(id, r.Family, r.TopNotes, r.MiddleNotes, r.BaseNotes, r.Season, r.Occasion, r.Description);
            db.FragranceAttributes.Add(x);
        }
        else
            x.Update(r.Family, r.TopNotes, r.MiddleNotes, r.BaseNotes, r.Season, r.Occasion, r.Description);
        await db.SaveChangesAsync(ct);
        return Ok(new FragranceAttributeDto(x.Id, id, x.Family, x.TopNotes, x.MiddleNotes, x.BaseNotes, x.Season, x.Occasion, x.Description));
    }
    [HttpGet("{id:guid}/cosmetics"), HasPermission("Item.View")]
    public async Task<IActionResult> Cosmetics(Guid id, CancellationToken ct) => Ok(await db.CosmeticsAttributes.AsNoTracking().Where(x => x.ItemId == id).Select(x => new CosmeticsAttributeDto(x.Id, x.ItemId, x.Ingredients, x.SkinType, x.Shade, x.PaoMonths, x.RegulatoryDocuments, x.Description)).SingleOrDefaultAsync(ct));
    [HttpPut("{id:guid}/cosmetics"), HasPermission("Item.Edit")]
    public async Task<IActionResult> SetCosmetics(Guid id, CosmeticsAttributeRequest r, CancellationToken ct)
    {
        if (!await db.Items.AnyAsync(i => i.Id == id, ct))
            return NotFound();
        var x = await db.CosmeticsAttributes.SingleOrDefaultAsync(a => a.ItemId == id, ct);
        if (x is null)
        {
            x = new CosmeticsAttribute(id, r.Ingredients, r.SkinType, r.Shade, r.PaoMonths, r.RegulatoryDocuments, r.Description);
            db.CosmeticsAttributes.Add(x);
        }
        else
            x.Update(r.Ingredients, r.SkinType, r.Shade, r.PaoMonths, r.RegulatoryDocuments, r.Description);
        await db.SaveChangesAsync(ct);
        return Ok(new CosmeticsAttributeDto(x.Id, id, x.Ingredients, x.SkinType, x.Shade, x.PaoMonths, x.RegulatoryDocuments, x.Description));
    }

    private async Task<bool> ReferencesValid(Guid category, Guid? brand, Guid? manufacturer, Guid productType, Guid uom, Guid tracking, CancellationToken ct)
    {
        var c = await db.ItemCategories.SingleOrDefaultAsync(x => x.Id == category && x.IsActive, ct);
        if (c is null)
            return false;
        if (brand.HasValue && !await db.Brands.AnyAsync(x => x.Id == brand.Value && x.IsActive, ct))
            return false;
        if (manufacturer.HasValue && !await db.Manufacturers.AnyAsync(x => x.Id == manufacturer.Value && x.IsActive, ct))
            return false;
        return await db.ProductTypes.AnyAsync(x => x.Id == productType && x.IsActive, ct) && await db.Uoms.AnyAsync(x => x.Id == uom && x.IsActive, ct) && await db.TrackingMethods.AnyAsync(x => x.Id == tracking && x.IsActive, ct);
    }
    private async Task<bool> TrackingValid(Guid trackingId, string? barcode, CancellationToken ct)
    {
        var t = await db.TrackingMethods.AsNoTracking().SingleOrDefaultAsync(x => x.Id == trackingId && x.IsActive, ct);
        return t is not null;
    }
    /// <summary>The selling price per base unit in the sales currency (tasks20 T122).</summary>
    [HttpPut("{id:guid}/list-price"), HasPermission("Item.Edit")]
    public async Task<ActionResult<ItemDto>> SetListPrice(Guid id, SetItemListPriceRequest r, CancellationToken ct)
    {
        if (r.ListPrice is < 0) return BadRequest(new { error = "The list price cannot be negative." });
        var item = await db.Items.FirstOrDefaultAsync(i => i.Id == id, ct);
        if (item is null) return NotFound();
        item.SetListPrice(r.ListPrice);
        await db.SaveChangesAsync(ct);
        return Ok(ToDto(item));
    }

    /// <summary>Fragile, flammable (from the safety data sheet, set by a person) and shelf life (tasks20 T135).</summary>
    [HttpPut("{id:guid}/storage-flags"), HasPermission("Item.Edit")]
    public async Task<ActionResult<ItemDto>> SetStorageFlags(Guid id, SetItemStorageFlagsRequest r, CancellationToken ct)
    {
        if (r.ShelfLifeDays is <= 0) return BadRequest(new { error = "Shelf life must be more than 0 days." });
        var item = await db.Items.FirstOrDefaultAsync(i => i.Id == id, ct);
        if (item is null) return NotFound();
        item.SetStorageFlags(r.IsFragile, r.IsFlammable, r.ShelfLifeDays);
        await db.SaveChangesAsync(ct);
        return Ok(ToDto(item));
    }

    /// <summary>tasks20 T173: the system never classifies; this records what the SDS says, with the document and the person.</summary>
    [HttpPut("{id:guid}/dangerous-goods"), HasPermission("Item.Edit")]
    public async Task<IActionResult> SetDangerousGoods(Guid id, SetItemDangerousGoodsRequest r, CancellationToken ct)
    {
        var item = await db.Items.FirstOrDefaultAsync(i => i.Id == id, ct);
        if (item is null) return NotFound();
        if (r.SdsDocumentId is { } doc && !await db.Documents.AnyAsync(d => d.Id == doc, ct))
            return BadRequest(new { error = "The safety data sheet document was not found." });
        try
        {
            item.SetDangerousGoods(r.UnNumber, r.DgClass, r.PackingGroup, r.SdsDocumentId, currentUser.UserId);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { error = ex.Message });
        }
        await db.SaveChangesAsync(ct);
        return Ok(new { item.Id, item.UnNumber, item.DgClass, item.PackingGroup, item.SdsDocumentId, item.DgRecordedBy });
    }

    private static ItemDto ToDto(Item x) => new(x.Id, x.Sku, x.NameEn, x.NameAr, x.Description, x.CategoryId, x.Category != null ? x.Category.Name : null, x.BrandId, x.Brand != null ? x.Brand.Name : null, x.ManufacturerId, x.Manufacturer != null ? x.Manufacturer.Name : null, x.ProductTypeId, x.ProductType != null ? x.ProductType.Name : null, x.BaseUomId, x.BaseUom != null ? x.BaseUom.Code : null, x.TrackingMethodId, x.TrackingMethod != null ? x.TrackingMethod.Name : null, x.WeightKg, x.LengthCm, x.WidthCm, x.HeightCm, x.TemperatureMin, x.TemperatureMax, x.HumidityMin, x.HumidityMax, x.StorageType, x.MinStock, x.MaxStock, x.ReorderPoint, x.SafetyStock, x.Status, x.Barcode, x.Size, x.Concentration, x.IsDraft, x.ListPrice, x.IsFragile, x.IsFlammable, x.ShelfLifeDays, x.UnNumber, x.DgClass, x.PackingGroup, x.SdsDocumentId);
}
