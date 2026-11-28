using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/gift-sets"), Authorize(Policy = "FullSession")]
public sealed class GiftSetsController(AppDbContext db) : ControllerBase
{
    [HttpGet, HasPermission("GiftSet.View")]
    public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken ct)
    {
        var p = Math.Max(page ?? 1, 1);
        var s = Math.Clamp(pageSize ?? 20, 1, 100);
        var q = db.GiftSetDefinitions.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var t = search.Trim();
            q = q.Where(x => x.BundleSku.Contains(t) || x.NameEn.Contains(t) || (x.NameAr != null && x.NameAr.Contains(t)));
        }
        var total = await q.CountAsync(ct);
        var rows = await q.OrderBy(x => x.BundleSku).Skip((p - 1) * s).Take(s).Select(x => new GiftSetDto(x.Id, x.BundleSku, x.NameEn, x.NameAr, x.Type, x.PackagingMaterials, x.AssemblyMethod, x.Barcode, x.Status, x.Components.Select(c => new GiftSetComponentDto(c.Id, c.ItemId, c.Item!.Sku, c.Item.NameEn, c.VariantId, c.Variant != null ? c.Variant.VariantSku : null, c.Quantity, c.Notes)).ToList())).ToListAsync(ct);
        return Ok(new
        {
            items = rows,
            total,
            page = p,
            pageSize = s
        });
    }
    [HttpGet("{id:guid}"), HasPermission("GiftSet.View")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var x = await db.GiftSetDefinitions.AsNoTracking().Where(x => x.Id == id).Select(x => new GiftSetDto(x.Id, x.BundleSku, x.NameEn, x.NameAr, x.Type, x.PackagingMaterials, x.AssemblyMethod, x.Barcode, x.Status, x.Components.Select(c => new GiftSetComponentDto(c.Id, c.ItemId, c.Item!.Sku, c.Item.NameEn, c.VariantId, c.Variant != null ? c.Variant.VariantSku : null, c.Quantity, c.Notes)).ToList())).SingleOrDefaultAsync(ct);
        return x is null ? NotFound() : Ok(x);
    }
    [HttpPost, HasPermission("GiftSet.Create")]
    public async Task<IActionResult> Create(GiftSetRequest r, CancellationToken ct)
    {
        if (await db.GiftSetDefinitions.AnyAsync(x => x.BundleSku == r.BundleSku.Trim().ToUpper(), ct))
            return Conflict(new
            {
                error = "Bundle SKU already exists."
            });
        if (r.Components.Count == 0)
            return BadRequest(new
            {
                error = "At least one component is required."
            });
        foreach (var c in r.Components)
        {
            if (c.Quantity <= 0 || !await db.Items.AnyAsync(i => i.Id == c.ItemId, ct))
                return BadRequest(new
                {
                    error = "Each component requires a valid item and positive quantity."
                });
            if (c.VariantId.HasValue && !await db.ProductVariants.AnyAsync(v => v.Id == c.VariantId && v.ItemId == c.ItemId, ct))
                return BadRequest(new
                {
                    error = "Variant must belong to the selected item."
                });
        }
        var g = new GiftSetDefinition(r.BundleSku, r.NameEn, r.NameAr, r.Type, r.PackagingMaterials, r.AssemblyMethod, r.Barcode, r.Status);
        foreach (var c in r.Components)
            g.Components.Add(new GiftSetComponent(g.Id, c.ItemId, c.VariantId, c.Quantity, c.Notes));
        db.GiftSetDefinitions.Add(g);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new
        {
            id = g.Id,
            version = "1.0"
        }, await GetDto(g.Id, ct));
    }
    [HttpPut("{id:guid}"), HasPermission("GiftSet.Edit")]
    public async Task<IActionResult> Update(Guid id, GiftSetRequest r, CancellationToken ct)
    {
        var g = await db.GiftSetDefinitions.Include(x => x.Components).SingleOrDefaultAsync(x => x.Id == id, ct);
        if (g is null)
            return NotFound();
        if (r.Components.Count == 0)
            return BadRequest(new
            {
                error = "At least one component is required."
            });
        foreach (var c in r.Components)
        {
            if (c.Quantity <= 0 || !await db.Items.AnyAsync(i => i.Id == c.ItemId, ct))
                return BadRequest(new
                {
                    error = "Each component requires a valid item and positive quantity."
                });
            if (c.VariantId.HasValue && !await db.ProductVariants.AnyAsync(v => v.Id == c.VariantId && v.ItemId == c.ItemId, ct))
                return BadRequest(new
                {
                    error = "Variant must belong to the selected item."
                });
        }
        g.Update(r.NameEn, r.NameAr, r.Type, r.PackagingMaterials, r.AssemblyMethod, r.Barcode, r.Status);
        db.GiftSetComponents.RemoveRange(g.Components);
        foreach (var c in r.Components)
            g.Components.Add(new GiftSetComponent(g.Id, c.ItemId, c.VariantId, c.Quantity, c.Notes));
        await db.SaveChangesAsync(ct);
        return Ok(await GetDto(id, ct));
    }
    [HttpDelete("{id:guid}"), HasPermission("GiftSet.Edit")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var g = await db.GiftSetDefinitions.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (g is null)
            return NotFound();
        g.MarkDeleted();
        await db.SaveChangesAsync(ct);
        return NoContent();
    }
    private Task<GiftSetDto?> GetDto(Guid id, CancellationToken ct) => db.GiftSetDefinitions.AsNoTracking().Where(x => x.Id == id).Select(x => new GiftSetDto(x.Id, x.BundleSku, x.NameEn, x.NameAr, x.Type, x.PackagingMaterials, x.AssemblyMethod, x.Barcode, x.Status, x.Components.Select(c => new GiftSetComponentDto(c.Id, c.ItemId, c.Item!.Sku, c.Item.NameEn, c.VariantId, c.Variant != null ? c.Variant.VariantSku : null, c.Quantity, c.Notes)).ToList())).SingleOrDefaultAsync(ct);
}
