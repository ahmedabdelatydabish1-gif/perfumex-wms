using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/customers"), Authorize(Policy = "FullSession")]
public sealed class CustomersController(AppDbContext db) : ControllerBase
{
    [HttpGet, HasPermission("Customer.View")]
    public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] string? status, [FromQuery] string? type, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken ct)
    {
        var p = Math.Max(1, page ?? 1); var size = Math.Clamp(pageSize ?? 20, 1, 100); var q = db.Customers.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(search)) { var s = search.Trim(); q = q.Where(x => x.Code.Contains(s) || x.NameEn.Contains(s) || (x.NameAr != null && x.NameAr.Contains(s)) || (x.ContactPhone != null && x.ContactPhone.Contains(s))); }
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(x => x.Status == status);
        if (!string.IsNullOrWhiteSpace(type)) q = q.Where(x => x.Type == type);
        var total = await q.CountAsync(ct); var entities = await q.OrderBy(x => x.Code).Skip((p - 1) * size).Take(size).ToListAsync(ct);
        return Ok(new { items = entities.Select(Dto).ToList(), total, page = p, pageSize = size });
    }

    [HttpGet("{id:guid}"), HasPermission("Customer.View")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) { var c = await db.Customers.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct); return c is null ? NotFound() : Ok(Dto(c)); }

    [HttpPost, HasPermission("Customer.Create")]
    public async Task<IActionResult> Create(CustomerRequest r, CancellationToken ct)
    {
        var code = r.Code.Trim().ToUpperInvariant();
        if (await db.Customers.AnyAsync(x => x.Code == code, ct)) return Conflict(new { error = "Customer code already exists." });
        if (r.MinimumRemainingShelfLifeDays < 0 || (r.CountryCode != null && !await db.Countries.AnyAsync(x => x.Code == r.CountryCode.ToUpper() && x.IsActive, ct))) return BadRequest(new { error = "Invalid country or shelf-life value." });
        var c = new Customer(code, r.NameEn, r.NameAr, r.ContactName, r.ContactEmail, r.ContactPhone, r.Address, r.CountryCode, r.City, r.Type, r.DeliveryPreferences, r.MinimumRemainingShelfLifeDays, r.Status);
        db.Customers.Add(c); await db.SaveChangesAsync(ct); return CreatedAtAction(nameof(Get), new { id = c.Id, version = "1.0" }, Dto(c));
    }

    [HttpPut("{id:guid}"), HasPermission("Customer.Edit")]
    public async Task<IActionResult> Update(Guid id, CustomerRequest r, CancellationToken ct)
    {
        var c = await db.Customers.SingleOrDefaultAsync(x => x.Id == id, ct); if (c is null) return NotFound();
        if (r.MinimumRemainingShelfLifeDays < 0 || (r.CountryCode != null && !await db.Countries.AnyAsync(x => x.Code == r.CountryCode.ToUpper() && x.IsActive, ct))) return BadRequest(new { error = "Invalid country or shelf-life value." });
        c.Update(r.NameEn, r.NameAr, r.ContactName, r.ContactEmail, r.ContactPhone, r.Address, r.CountryCode, r.City, r.Type, r.DeliveryPreferences, r.MinimumRemainingShelfLifeDays, r.Status); await db.SaveChangesAsync(ct); return Ok(Dto(c));
    }

    [HttpDelete("{id:guid}"), HasPermission("Customer.Edit")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken ct) { var c = await db.Customers.SingleOrDefaultAsync(x => x.Id == id, ct); if (c is null) return NotFound(); c.Deactivate(); await db.SaveChangesAsync(ct); return NoContent(); }

    
    [HttpPost("quick-create"), HasPermission("Customer.Create")]
    public async Task<IActionResult> QuickCreate(QuickCreateCustomerRequest r, CancellationToken ct)
    {
        var code = r.Code.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(r.NameEn)) return BadRequest(new { error = "Code and English name are required." });
        if (await db.Customers.AnyAsync(x => x.Code == code, ct)) return Conflict(new { error = "Customer code already exists." });
        if (r.MinimumRemainingShelfLifeDays < 0 || (r.CountryCode != null && !await db.Countries.AnyAsync(x => x.Code == r.CountryCode.ToUpper() && x.IsActive, ct))) return BadRequest(new { error = "Invalid country or shelf-life value." });
        var c = new Customer(code, r.NameEn, r.NameAr, r.ContactPhone, null, r.ContactPhone, null, r.CountryCode, r.City, r.Type ?? "Retail", null, r.MinimumRemainingShelfLifeDays ?? 0, "Active");
        db.Customers.Add(c);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new { id = c.Id, version = "1.0" }, Dto(c));
    }

    /// <summary>The credit limit and the open balance used by the sales order credit check (tasks20 T124).</summary>
    [HttpPut("{id:guid}/credit"), HasPermission("Customer.Edit")]
    public async Task<IActionResult> SetCredit(Guid id, SetCustomerCreditRequest r, CancellationToken ct)
    {
        if (r.CreditLimit is < 0 || r.OutstandingBalance < 0) return BadRequest(new { error = "The limit and the balance cannot be negative." });
        var c = await db.Customers.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (c is null) return NotFound();
        c.SetCredit(r.CreditLimit, r.OutstandingBalance);
        await db.SaveChangesAsync(ct);
        return Ok(Dto(c));
    }

private static CustomerDto Dto(Customer x) => new(x.Id, x.Code, x.NameEn, x.NameAr, x.ContactName, x.ContactEmail, x.ContactPhone, x.Address, x.CountryCode, x.City, x.Type, x.DeliveryPreferences, x.MinimumRemainingShelfLifeDays, x.Status, x.CreditLimit, x.OutstandingBalance);
}
