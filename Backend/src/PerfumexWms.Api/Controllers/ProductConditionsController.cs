using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/product-conditions"), Authorize(Policy = "FullSession")]
public sealed class ProductConditionsController(AppDbContext db) : ControllerBase
{
    [HttpGet, HasPermission("ProductCondition.View")]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await db.ProductConditions.AsNoTracking().OrderBy(x => x.SortOrder).Select(x => new ProductConditionDto(x.Id, x.Code, x.NameEn, x.NameAr, x.IsSellable, x.IsQcRequired, x.DefaultStockStatus, x.AllowedOperations, x.SortOrder, x.IsActive)).ToListAsync(ct));
    [HttpPost, HasPermission("ProductCondition.Create")]
    public async Task<IActionResult> Create(ProductConditionRequest r, CancellationToken ct)
    {
        if (await db.ProductConditions.AnyAsync(x => x.Code == r.Code.Trim().ToUpper(), ct))
            return Conflict(new
            {
                error = "Condition code already exists."
            });
        var c = new ProductCondition(r.Code, r.NameEn, r.NameAr, r.IsSellable, r.IsQcRequired, r.DefaultStockStatus, r.AllowedOperations, r.SortOrder, r.IsActive);
        db.ProductConditions.Add(c);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new
        {
            id = c.Id,
            version = "1.0"
        }, ToDto(c));
    }
    [HttpGet("{id:guid}"), HasPermission("ProductCondition.View")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var c = await db.ProductConditions.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct);
        return c is null ? NotFound() : Ok(ToDto(c));
    }
    [HttpPut("{id:guid}"), HasPermission("ProductCondition.Edit")]
    public async Task<IActionResult> Update(Guid id, ProductConditionRequest r, CancellationToken ct)
    {
        var c = await db.ProductConditions.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (c is null)
            return NotFound();
        c.Update(r.NameEn, r.NameAr, r.IsSellable, r.IsQcRequired, r.DefaultStockStatus, r.AllowedOperations, r.SortOrder, r.IsActive);
        await db.SaveChangesAsync(ct);
        return Ok(ToDto(c));
    }
    [HttpPost("validate-operation"), HasPermission("ProductCondition.View")]
    public async Task<IActionResult> ValidateOperation([FromQuery] string conditionCode, [FromQuery] string operation, CancellationToken ct)
    {
        var c = await db.ProductConditions.AsNoTracking().SingleOrDefaultAsync(x => x.Code == conditionCode.ToUpper() && x.IsActive, ct);
        if (c is null)
            return NotFound();
        var allowed = c.AllowedOperations.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        var ok = allowed.Contains(operation, StringComparer.OrdinalIgnoreCase) && (!new[] { "Pick", "Allocate", "Dispatch", "Ship" }.Contains(operation, StringComparer.OrdinalIgnoreCase) || c.IsSellable);
        return ok ? Ok(new
        {
            allowed = true
        }) : UnprocessableEntity(new
        {
            allowed = false,
            reason = c.IsSellable ? "Operation is not allowed for this condition." : "Non-sellable product condition blocks allocation and dispatch."
        });
    }
    [HttpPost("history"), HasPermission("Item.Edit")]
    public async Task<IActionResult> LogChange([FromQuery] Guid? itemId, [FromQuery] Guid? variantId, [FromQuery] string? batchNumber, [FromQuery] string oldConditionCode, [FromQuery] string newConditionCode, [FromQuery] string? reason, CancellationToken ct)
    {
        var h = new ProductConditionHistory(itemId, variantId, batchNumber, oldConditionCode, newConditionCode, reason, User.Identity?.Name);
        db.ProductConditionHistories.Add(h);
        await db.SaveChangesAsync(ct);
        return Ok(new
        {
            h.Id,
            h.ChangedAt
        });
    }
    [HttpDelete("{id:guid}"), HasPermission("ProductCondition.Edit")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var c = await db.ProductConditions.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (c is null)
            return NotFound();
        c.MarkDeleted();
        c.Deactivate();
        await db.SaveChangesAsync(ct);
        return NoContent();
    }
    private static ProductConditionDto ToDto(ProductCondition c) => new(c.Id, c.Code, c.NameEn, c.NameAr, c.IsSellable, c.IsQcRequired, c.DefaultStockStatus, c.AllowedOperations, c.SortOrder, c.IsActive);
}
