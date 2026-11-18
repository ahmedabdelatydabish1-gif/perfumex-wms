using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Application.Paging;
using PerfumexWms.Application.QuickCreate;
using PerfumexWms.Application.Validation;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>Brands CRUD, logo uploads, supplier distributor authorization, document verification and audit history.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/brands")]
[Authorize(Policy = "FullSession")]
public sealed class BrandsController(
    AppDbContext db,
    IRequestValidator validator,
    IQuickCreator<QuickCreateBrandRequest> quickCreator,
    IWebHostEnvironment environment,
    ICurrentUser currentUser) : ControllerBase
{
    private static readonly HashSet<string> AllowedImageExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".png", ".jpg", ".jpeg", ".webp", ".svg"
    };

    private const long MaxLogoSizeBytes = 2 * 1024 * 1024; // 2MB

    [HttpGet, HasPermission("Brand.View")]
    public async Task<ActionResult<PagedResult<BrandDto>>> List(
        [FromQuery] string? search,
        [FromQuery] string? countryCode,
        [FromQuery] Guid? manufacturerId,
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken cancellationToken)
    {
        var pageNumber = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 20, 1, 100);

        var query = db.Brands.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(countryCode))
        {
            query = query.Where(b => b.CountryCode == countryCode.Trim().ToUpperInvariant());
        }

        if (manufacturerId.HasValue)
        {
            query = query.Where(b => b.ManufacturerId == manufacturerId.Value);
        }

        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            query = query.Where(b => b.Code.Contains(term) || b.Name.Contains(term) || (b.NameAr != null && b.NameAr.Contains(term)));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await query.OrderBy(b => b.Name)
            .Skip((pageNumber - 1) * size)
            .Take(size)
            .Select(b => new BrandDto(
                b.Id,
                b.Code,
                b.Name,
                b.NameAr,
                b.LogoUrl,
                b.CountryCode,
                b.ManufacturerId,
                b.Manufacturer != null ? b.Manufacturer.Name : null,
                b.Website,
                b.Classification,
                b.Description,
                b.IsActive,
                b.Suppliers.Count(s => !s.IsDeleted && s.IsActive),
                b.Documents.Count(d => !d.IsDeleted)))
            .ToListAsync(cancellationToken);

        return Ok(new PagedResult<BrandDto>(items, total, pageNumber, size));
    }

    [HttpGet("{id:guid}"), HasPermission("Brand.View")]
    public async Task<ActionResult<BrandDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var item = await db.Brands.AsNoTracking()
            .Where(b => b.Id == id)
            .Select(b => new BrandDto(
                b.Id,
                b.Code,
                b.Name,
                b.NameAr,
                b.LogoUrl,
                b.CountryCode,
                b.ManufacturerId,
                b.Manufacturer != null ? b.Manufacturer.Name : null,
                b.Website,
                b.Classification,
                b.Description,
                b.IsActive,
                b.Suppliers.Count(s => !s.IsDeleted && s.IsActive),
                b.Documents.Count(d => !d.IsDeleted)))
            .SingleOrDefaultAsync(cancellationToken);

        return item is null ? NotFound() : Ok(item);
    }

    [HttpPost, HasPermission("Brand.Create")]
    public async Task<ActionResult<BrandDto>> Create([FromBody] CreateBrandRequest request, CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Brands.AnyAsync(b => b.Code == code, cancellationToken))
        {
            throw BusinessRuleErrors.CodeExists();
        }

        var brand = new Brand(
            code: code,
            name: request.Name,
            nameAr: request.NameAr,
            countryCode: request.CountryCode,
            manufacturerId: request.ManufacturerId,
            website: request.Website,
            classification: request.Classification,
            description: request.Description);

        db.Brands.Add(brand);
        await db.SaveChangesAsync(cancellationToken);

        var dto = new BrandDto(
            brand.Id,
            brand.Code,
            brand.Name,
            brand.NameAr,
            brand.LogoUrl,
            brand.CountryCode,
            brand.ManufacturerId,
            null,
            brand.Website,
            brand.Classification,
            brand.Description,
            brand.IsActive,
            0,
            0);

        return CreatedAtAction(nameof(Get), new { id = brand.Id, version = "1.0" }, dto);
    }

    [HttpPut("{id:guid}"), HasPermission("Brand.Edit")]
    public async Task<ActionResult<BrandDto>> Update(Guid id, [FromBody] UpdateBrandRequest request, CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var brand = await db.Brands
            .Include(b => b.Suppliers)
            .Include(b => b.Documents)
            .SingleOrDefaultAsync(b => b.Id == id, cancellationToken);

        if (brand is null) return NotFound();

        if (!string.IsNullOrWhiteSpace(request.Code))
        {
            var newCode = request.Code.Trim().ToUpperInvariant();
            if (newCode != brand.Code)
            {
                if (await db.Brands.AnyAsync(b => b.Code == newCode && b.Id != id, cancellationToken))
                {
                    throw BusinessRuleErrors.CodeExists();
                }
                brand.UpdateCode(newCode);
            }
        }

        brand.Update(
            request.Name,
            request.NameAr,
            request.CountryCode,
            request.ManufacturerId,
            request.Website,
            request.Classification,
            request.Description,
            request.IsActive);

        if (!string.IsNullOrWhiteSpace(request.LogoUrl))
        {
            brand.SetLogoUrl(request.LogoUrl);
        }

        await db.SaveChangesAsync(cancellationToken);

        return Ok(new BrandDto(
            brand.Id,
            brand.Code,
            brand.Name,
            brand.NameAr,
            brand.LogoUrl,
            brand.CountryCode,
            brand.ManufacturerId,
            null,
            brand.Website,
            brand.Classification,
            brand.Description,
            brand.IsActive,
            brand.Suppliers.Count(s => !s.IsDeleted && s.IsActive),
            brand.Documents.Count(d => !d.IsDeleted)));
    }

    [HttpDelete("{id:guid}"), HasPermission("Brand.Edit")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var brand = await db.Brands
            .Include(b => b.Suppliers)
            .Include(b => b.Documents)
            .SingleOrDefaultAsync(b => b.Id == id, cancellationToken);

        if (brand is null) return NotFound();

        foreach (var supplier in brand.Suppliers)
        {
            db.BrandSuppliers.Remove(supplier);
        }

        foreach (var doc in brand.Documents)
        {
            db.BrandDocuments.Remove(doc);
        }

        db.Brands.Remove(brand);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/logo"), HasPermission("Brand.Edit")]
    public async Task<ActionResult<object>> UploadLogo(Guid id, IFormFile? file, CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            throw new ValidationAppException([new FieldError("file", MessageKeys.Required, "Image file is required.")]);
        }

        if (file.Length > MaxLogoSizeBytes)
        {
            throw new ValidationAppException([new FieldError("file", "file_too_large", "Brand logo must not exceed 2MB.")]);
        }

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrEmpty(ext) || !AllowedImageExtensions.Contains(ext))
        {
            throw new ValidationAppException([new FieldError("file", "invalid_image_type", "Allowed formats: PNG, JPG, JPEG, WEBP, SVG.")]);
        }

        var brand = await db.Brands.SingleOrDefaultAsync(b => b.Id == id, cancellationToken);
        if (brand is null) return NotFound();

        // Save file to wwwroot/uploads/brands/
        var uploadsDir = Path.Combine(environment.WebRootPath ?? Path.Combine(Directory.GetCurrentDirectory(), "wwwroot"), "uploads", "brands");
        Directory.CreateDirectory(uploadsDir);

        var safeFileName = $"{brand.Id}_{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
        var physicalPath = Path.Combine(uploadsDir, safeFileName);

        await using (var stream = new FileStream(physicalPath, FileMode.Create))
        {
            await file.CopyToAsync(stream, cancellationToken);
        }

        var publicUrl = $"/uploads/brands/{safeFileName}";
        brand.SetLogoUrl(publicUrl);
        await db.SaveChangesAsync(cancellationToken);

        return Ok(new { logoUrl = publicUrl });
    }

    // --- Linked Suppliers ---

    [HttpGet("{id:guid}/suppliers"), HasPermission("Brand.View")]
    public async Task<ActionResult<IReadOnlyList<BrandSupplierDto>>> ListSuppliers(Guid id, CancellationToken cancellationToken)
    {
        var suppliers = await db.BrandSuppliers
            .AsNoTracking()
            .Where(s => s.BrandId == id && !s.IsDeleted)
            .OrderBy(s => s.SupplierName)
            .Select(s => new BrandSupplierDto(
                s.Id,
                s.BrandId,
                s.SupplierId,
                s.SupplierName,
                s.RelationshipType,
                s.IsAuthorized,
                s.ContractNumber,
                s.StartDate,
                s.EndDate,
                s.Notes,
                s.IsActive))
            .ToListAsync(cancellationToken);

        return Ok(suppliers);
    }

    [HttpPost("{id:guid}/suppliers"), HasPermission("Brand.Edit")]
    public async Task<ActionResult<BrandSupplierDto>> AddSupplier(Guid id, [FromBody] AddBrandSupplierRequest request, CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var brandExists = await db.Brands.AnyAsync(b => b.Id == id, cancellationToken);
        if (!brandExists) return NotFound();

        var exists = await db.BrandSuppliers.AnyAsync(s => s.BrandId == id && s.SupplierId == request.SupplierId, cancellationToken);
        if (exists)
        {
            throw new ValidationAppException([new FieldError("supplierId", "duplicate_supplier", "This supplier is already linked to this brand.")]);
        }

        var supplier = new BrandSupplier(
            brandId: id,
            supplierId: request.SupplierId,
            supplierName: request.SupplierName,
            relationshipType: request.RelationshipType,
            isAuthorized: request.IsAuthorized,
            contractNumber: request.ContractNumber,
            startDate: request.StartDate,
            endDate: request.EndDate,
            notes: request.Notes);

        db.BrandSuppliers.Add(supplier);
        await db.SaveChangesAsync(cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new BrandSupplierDto(
            supplier.Id,
            supplier.BrandId,
            supplier.SupplierId,
            supplier.SupplierName,
            supplier.RelationshipType,
            supplier.IsAuthorized,
            supplier.ContractNumber,
            supplier.StartDate,
            supplier.EndDate,
            supplier.Notes,
            supplier.IsActive));
    }

    [HttpDelete("{id:guid}/suppliers/{supplierLinkId:guid}"), HasPermission("Brand.Edit")]
    public async Task<IActionResult> RemoveSupplier(Guid id, Guid supplierLinkId, CancellationToken cancellationToken)
    {
        var link = await db.BrandSuppliers.SingleOrDefaultAsync(s => s.BrandId == id && s.Id == supplierLinkId, cancellationToken);
        if (link is null) return NotFound();

        db.BrandSuppliers.Remove(link);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    // --- Linked Documents ---

    [HttpGet("{id:guid}/documents"), HasPermission("Brand.View")]
    public async Task<ActionResult<IReadOnlyList<BrandDocumentDto>>> ListDocuments(Guid id, CancellationToken cancellationToken)
    {
        var docs = await db.BrandDocuments
            .AsNoTracking()
            .Where(d => d.BrandId == id && !d.IsDeleted)
            .OrderByDescending(d => d.CreatedAt)
            .Select(d => new BrandDocumentDto(
                d.Id,
                d.BrandId,
                d.DocumentType,
                d.Title,
                d.DocumentNumber,
                d.FileUrl,
                d.FileName,
                d.FileSize,
                d.IssueDate,
                d.ExpiryDate,
                d.VerificationStatus,
                d.VerifiedBy,
                d.VerifiedAt,
                d.VerificationNotes,
                d.Notes))
            .ToListAsync(cancellationToken);

        return Ok(docs);
    }

    [HttpPost("{id:guid}/documents"), HasPermission("Brand.Edit")]
    public async Task<ActionResult<BrandDocumentDto>> AddDocument(Guid id, [FromBody] AddBrandDocumentRequest request, CancellationToken cancellationToken)
    {
        await validator.ValidateAsync(request, cancellationToken);

        var brandExists = await db.Brands.AnyAsync(b => b.Id == id, cancellationToken);
        if (!brandExists) return NotFound();

        var doc = new BrandDocument(
            brandId: id,
            documentType: request.DocumentType,
            title: request.Title,
            documentNumber: request.DocumentNumber,
            fileUrl: request.FileUrl,
            fileName: request.FileName,
            fileSize: request.FileSize,
            issueDate: request.IssueDate,
            expiryDate: request.ExpiryDate,
            verificationStatus: request.VerificationStatus,
            notes: request.Notes);

        db.BrandDocuments.Add(doc);
        await db.SaveChangesAsync(cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new BrandDocumentDto(
            doc.Id,
            doc.BrandId,
            doc.DocumentType,
            doc.Title,
            doc.DocumentNumber,
            doc.FileUrl,
            doc.FileName,
            doc.FileSize,
            doc.IssueDate,
            doc.ExpiryDate,
            doc.VerificationStatus,
            doc.VerifiedBy,
            doc.VerifiedAt,
            doc.VerificationNotes,
            doc.Notes));
    }

    [HttpPost("{id:guid}/documents/{docId:guid}/verify"), HasPermission("Brand.Edit")]
    public async Task<ActionResult<BrandDocumentDto>> VerifyDocument(Guid id, Guid docId, [FromBody] VerifyBrandDocumentRequest request, CancellationToken cancellationToken)
    {
        var doc = await db.BrandDocuments.SingleOrDefaultAsync(d => d.BrandId == id && d.Id == docId, cancellationToken);
        if (doc is null) return NotFound();

        doc.Verify(request.VerificationStatus, currentUser.Username ?? "User", request.Notes);
        await db.SaveChangesAsync(cancellationToken);

        return Ok(new BrandDocumentDto(
            doc.Id,
            doc.BrandId,
            doc.DocumentType,
            doc.Title,
            doc.DocumentNumber,
            doc.FileUrl,
            doc.FileName,
            doc.FileSize,
            doc.IssueDate,
            doc.ExpiryDate,
            doc.VerificationStatus,
            doc.VerifiedBy,
            doc.VerifiedAt,
            doc.VerificationNotes,
            doc.Notes));
    }

    // --- Edit History ---

    [HttpGet("{id:guid}/history"), HasPermission("Brand.View")]
    public async Task<ActionResult<IReadOnlyList<BrandHistoryDto>>> GetHistory(Guid id, CancellationToken cancellationToken)
    {
        var brand = await db.Brands.AsNoTracking().SingleOrDefaultAsync(b => b.Id == id, cancellationToken);
        if (brand is null) return NotFound();

        var history = new List<BrandHistoryDto>
        {
            new(brand.CreatedAt, brand.CreatedBy, "Created", $"Brand {brand.Code} ({brand.Name}) registered")
        };

        if (brand.UpdatedAt.HasValue)
        {
            history.Add(new(brand.UpdatedAt.Value, brand.UpdatedBy, "Updated", "Brand details or status modified"));
        }

        return Ok(history);
    }

    [HttpGet("exists"), HasPermission("Brand.View")]
    public async Task<ActionResult<DuplicateCheckResult>> Exists([FromQuery] string? code, [FromQuery] string? name, CancellationToken cancellationToken)
    {
        return Ok(await quickCreator.CheckDuplicateAsync(code, name, cancellationToken));
    }

    [HttpPost("quick"), HasPermission("Brand.Create")]
    public async Task<ActionResult<LookupItem>> QuickCreate([FromBody] QuickCreateBrandRequest request, CancellationToken cancellationToken)
    {
        var created = await quickCreator.CreateAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }
}
