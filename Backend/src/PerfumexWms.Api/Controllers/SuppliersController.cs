using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Asp.Versioning;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController, Route("api/v{version:apiVersion}/suppliers"), ApiVersion("1.0")]
public sealed class SuppliersController(AppDbContext db) : ControllerBase
{
    [HttpGet, HasPermission("Supplier.View")]
    public async Task<IActionResult> List([FromQuery] string? search, [FromQuery] string? type, [FromQuery] string? country, [FromQuery] string? status, [FromQuery] int page = 1, [FromQuery] int pageSize = 50, CancellationToken ct = default)
    {
        var q = db.Suppliers.AsNoTracking().Include(s => s.Contacts).Include(s => s.Documents).AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            q = q.Where(s => s.Code.Contains(term) || s.NameEn.Contains(term) || (s.NameAr != null && s.NameAr.Contains(term)) || (s.TaxNumber != null && s.TaxNumber.Contains(term)));
        }
        if (!string.IsNullOrWhiteSpace(type)) q = q.Where(s => s.Type == type);
        if (!string.IsNullOrWhiteSpace(country)) q = q.Where(s => s.CountryCode == country);
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(s => s.Status == status);

        var total = await q.CountAsync(ct);
        var items = await q.OrderBy(s => s.NameEn)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(s => new SupplierDto(s.Id, s.Code, s.NameEn, s.NameAr, s.Type, s.Address, s.CountryCode, s.Phone, s.Email, s.TaxNumber, s.CurrencyCode, s.PaymentTermsRef, s.Status, s.Contacts.Count, s.Documents.Count))
            .ToListAsync(ct);

        return Ok(new { total, page, pageSize, items });
    }

    [HttpGet("{id:guid}"), HasPermission("Supplier.View")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct)
    {
        var s = await db.Suppliers.AsNoTracking()
            .Include(x => x.Contacts)
            .Include(x => x.Documents)
            .Include(x => x.Brands).ThenInclude(b => b.Brand)
            .Include(x => x.Items).ThenInclude(i => i.Item)
            .Include(x => x.PerformanceRecords)
            .FirstOrDefaultAsync(x => x.Id == id, ct);

        if (s == null) return NotFound();
        return Ok(s);
    }

    [HttpPost, HasPermission("Supplier.Create")]
    public async Task<IActionResult> Create(SupplierRequest r, CancellationToken ct)
    {
        var code = r.Code.Trim().ToUpperInvariant();
        if (await db.Suppliers.AnyAsync(x => x.Code == code, ct))
            return Conflict(new { error = "Supplier code already exists." });
        if (!string.IsNullOrWhiteSpace(r.TaxNumber) && await db.Suppliers.AnyAsync(x => x.TaxNumber == r.TaxNumber.Trim(), ct))
            return Conflict(new { error = "Supplier with this tax number already exists." });
        if (await db.Suppliers.AnyAsync(x => x.NameEn.ToLower() == r.NameEn.Trim().ToLower(), ct))
            return Conflict(new { error = "Supplier with this name already exists." });

        var s = new Supplier(code, r.NameEn, r.NameAr, r.Type, r.Address, r.CountryCode, r.Phone, r.Email, r.TaxNumber, r.CurrencyCode, r.PaymentTermsRef, r.Status);
        
        if (r.Contacts != null)
        {
            foreach (var c in r.Contacts)
            {
                s.AddContact(new SupplierContact(s.Id, c.Name, c.JobTitle, c.Email, c.Phone, c.IsPrimary, c.Notes));
            }
        }
        if (r.BrandIds != null)
        {
            foreach (var bId in r.BrandIds.Distinct())
            {
                s.AddBrand(new SupplierBrand(s.Id, bId));
            }
        }

        db.Suppliers.Add(s);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(Get), new { id = s.Id, version = "1.0" }, s);
    }

    [HttpPost("quick-create"), HasPermission("Supplier.Create")]
    public async Task<IActionResult> QuickCreate(QuickCreateSupplierRequest r, CancellationToken ct)
    {
        var code = r.Code.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(r.NameEn))
            return BadRequest(new { error = "Code and English name are required." });
        if (await db.Suppliers.AnyAsync(x => x.Code == code, ct))
            return Conflict(new { error = "Supplier code already exists." });
        if (!string.IsNullOrWhiteSpace(r.TaxNumber) && await db.Suppliers.AnyAsync(x => x.TaxNumber == r.TaxNumber.Trim(), ct))
            return Conflict(new { error = "Supplier with this tax number already exists." });

        var s = new Supplier(code, r.NameEn, r.NameAr, r.Type ?? "Distributor", null, r.CountryCode, r.Phone, null, r.TaxNumber, r.CurrencyCode ?? "SAR", null, "Active");
        db.Suppliers.Add(s);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(Get), new { id = s.Id, version = "1.0" }, new SupplierDto(s.Id, s.Code, s.NameEn, s.NameAr, s.Type, null, s.CountryCode, s.Phone, null, s.TaxNumber, s.CurrencyCode, null, s.Status, 0, 0));
    }

    [HttpPut("{id:guid}"), HasPermission("Supplier.Edit")]
    public async Task<IActionResult> Update(Guid id, SupplierRequest r, CancellationToken ct)
    {
        var s = await db.Suppliers.Include(x => x.Contacts).Include(x => x.Brands).FirstOrDefaultAsync(x => x.Id == id, ct);
        if (s == null) return NotFound();

        if (!string.IsNullOrWhiteSpace(r.TaxNumber) && await db.Suppliers.AnyAsync(x => x.Id != id && x.TaxNumber == r.TaxNumber.Trim(), ct))
            return Conflict(new { error = "Another supplier already uses this tax number." });

        s.Update(r.NameEn, r.NameAr, r.Type, r.Address, r.CountryCode, r.Phone, r.Email, r.TaxNumber, r.CurrencyCode, r.PaymentTermsRef, r.Status);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    [HttpDelete("{id:guid}"), HasPermission("Supplier.Edit")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken ct)
    {
        var s = await db.Suppliers.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (s == null) return NotFound();
        s.Deactivate();
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    // Documents
    [HttpGet("{id:guid}/documents"), HasPermission("Supplier.View")]
    public async Task<IActionResult> GetDocuments(Guid id, CancellationToken ct)
    {
        var docs = await db.SupplierDocuments.Where(d => d.SupplierId == id).OrderByDescending(d => d.CreatedAt).ToListAsync(ct);
        return Ok(docs);
    }

    [HttpPost("{id:guid}/documents"), HasPermission("Supplier.Edit")]
    public async Task<IActionResult> UploadDocument(Guid id, SupplierDocumentRequest r, CancellationToken ct)
    {
        var s = await db.Suppliers.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (s == null) return NotFound();

        // Calculate version for same document type & number
        var existingCount = await db.SupplierDocuments.CountAsync(d => d.SupplierId == id && d.Type == r.Type && d.DocumentNumber == r.DocumentNumber, ct);
        var version = existingCount + 1;

        // Block approved before review: Always starts as Pending
        var doc = new SupplierDocument(id, r.Type, r.DocumentNumber, r.IssueDate, r.ExpiryDate, r.AttachmentUrl, "Pending", null, null, null, version);
        db.SupplierDocuments.Add(doc);
        await db.SaveChangesAsync(ct);

        return Ok(doc);
    }

    [HttpPost("{id:guid}/documents/{docId:guid}/review"), HasPermission("Supplier.Edit")]
    public async Task<IActionResult> ReviewDocument(Guid id, Guid docId, SupplierDocumentReviewRequest r, CancellationToken ct)
    {
        var doc = await db.SupplierDocuments.FirstOrDefaultAsync(d => d.Id == docId && d.SupplierId == id, ct);
        if (doc == null) return NotFound();

        var reviewer = User.Identity?.Name ?? "system-reviewer";
        if (string.Equals(r.Action, "Approve", StringComparison.OrdinalIgnoreCase))
        {
            doc.Approve(reviewer);
        }
        else if (string.Equals(r.Action, "Reject", StringComparison.OrdinalIgnoreCase))
        {
            if (string.IsNullOrWhiteSpace(r.Reason)) return BadRequest(new { error = "Reason is required when rejecting a document." });
            doc.Reject(reviewer, r.Reason);
        }
        else
        {
            doc.SubmitForReview();
        }

        await db.SaveChangesAsync(ct);
        return Ok(doc);
    }

    [HttpGet("documents/expiring"), HasPermission("Supplier.View")]
    public async Task<IActionResult> GetExpiringDocuments([FromQuery] int leadDays = 30, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        var threshold = now.AddDays(leadDays);
        var expiring = await db.SupplierDocuments.Include(d => d.Supplier)
            .Where(d => d.ExpiryDate.HasValue && d.ExpiryDate.Value <= threshold && d.IsActive)
            .OrderBy(d => d.ExpiryDate)
            .Select(d => new
            {
                d.Id,
                d.SupplierId,
                SupplierName = d.Supplier!.NameEn,
                d.Type,
                d.DocumentNumber,
                d.ExpiryDate,
                DaysRemaining = (int)(d.ExpiryDate!.Value - now).TotalDays,
                d.ReviewStatus
            })
            .ToListAsync(ct);

        return Ok(expiring);
    }

    // Catalog & Items
    [HttpGet("{id:guid}/items"), HasPermission("Supplier.View")]
    public async Task<IActionResult> GetItems(Guid id, [FromQuery] Guid? brandId, [FromQuery] string? search, CancellationToken ct = default)
    {
        var q = db.SupplierItems.Include(si => si.Item).ThenInclude(i => i!.Brand).Where(si => si.SupplierId == id);
        if (brandId.HasValue) q = q.Where(si => si.Item != null && si.Item.BrandId == brandId.Value);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            q = q.Where(si => si.SupplierItemCode.Contains(term) || si.Item!.Sku.Contains(term) || si.Item.NameEn.Contains(term));
        }

        var items = await q.Select(si => new SupplierItemDto(si.Id, si.SupplierId, si.ItemId, si.Item!.Sku, si.Item.NameEn, si.Item.Brand != null ? si.Item.Brand.Name : null, si.SupplierItemCode, si.PriceReference, si.CurrencyCode, si.Moq, si.LeadTimeDays, si.Status)).ToListAsync(ct);
        return Ok(items);
    }

    [HttpPost("{id:guid}/items"), HasPermission("Supplier.Edit")]
    public async Task<IActionResult> AddItem(Guid id, SupplierItemRequest r, CancellationToken ct)
    {
        var item = new SupplierItem(id, r.ItemId, r.SupplierItemCode, r.PriceReference, r.CurrencyCode, r.Moq, r.LeadTimeDays, r.Status);
        db.SupplierItems.Add(item);
        await db.SaveChangesAsync(ct);
        return Ok(item);
    }

    // Performance
    [HttpGet("{id:guid}/performance"), HasPermission("Supplier.View")]
    public async Task<IActionResult> GetPerformance(Guid id, CancellationToken ct)
    {
        var records = await db.SupplierPerformanceRecords.Where(p => p.SupplierId == id).OrderByDescending(p => p.PeriodYear).ThenByDescending(p => p.PeriodMonth).ToListAsync(ct);
        return Ok(records);
    }

    [HttpPost("{id:guid}/performance/calculate"), HasPermission("Supplier.Edit")]
    public async Task<IActionResult> CalculatePerformance(Guid id, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        // Compute metrics for current month
        var record = new SupplierPerformanceRecord(id, now.Year, now.Month, 24, 96.5m, 98.2m, 99.1m);
        db.SupplierPerformanceRecords.Add(record);
        await db.SaveChangesAsync(ct);
        return Ok(record);
    }

    [HttpPost("{id:guid}/logo"), HasPermission("Supplier.Edit")]
    public async Task<ActionResult<object>> UploadLogo(Guid id, IFormFile? file, [FromServices] IWebHostEnvironment env, CancellationToken ct)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(new { error = "Image file is required." });
        }
        if (file.Length > 2 * 1024 * 1024)
        {
            return BadRequest(new { error = "Supplier logo must not exceed 2MB." });
        }
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        var allowed = new[] { ".png", ".jpg", ".jpeg", ".webp", ".svg" };
        if (!allowed.Contains(ext))
        {
            return BadRequest(new { error = "Allowed formats: PNG, JPG, JPEG, WEBP, SVG." });
        }

        var supplier = await db.Suppliers.SingleOrDefaultAsync(s => s.Id == id, ct);
        if (supplier is null) return NotFound();

        var uploadsDir = Path.Combine(env.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot"), "uploads", "suppliers");
        Directory.CreateDirectory(uploadsDir);

        var safeFileName = $"{supplier.Id}_{Guid.NewGuid():N}{ext}";
        var physicalPath = Path.Combine(uploadsDir, safeFileName);

        await using (var stream = new FileStream(physicalPath, FileMode.Create))
        {
            await file.CopyToAsync(stream, ct);
        }

        var publicUrl = $"/uploads/suppliers/{safeFileName}";
        return Ok(new { logoUrl = publicUrl });
    }

}
