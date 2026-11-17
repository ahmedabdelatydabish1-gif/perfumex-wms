using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Organization;
using PerfumexWms.Domain.Companies;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

/// <summary>Companies the caller can see: list, read, create, update and deactivate (no hard delete).</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/companies")]
[Authorize(Policy = "FullSession")]
public sealed class CompaniesController(AppDbContext db) : ControllerBase
{
    [HttpGet, HasPermission("Company.View")]
    public async Task<ActionResult<OrganizationPage<CompanyDto>>> List(
        [FromQuery] string? search, [FromQuery] int? page, [FromQuery] int? pageSize, CancellationToken cancellationToken)
    {
        var (pageNumber, size) = OrganizationRules.Paging(page, pageSize);
        var query = db.Companies.AsNoTracking().AsQueryable();
        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            query = query.Where(company => company.Code.Contains(term) || company.Name.Contains(term));
        }

        var total = await query.CountAsync(cancellationToken);
        var items = await Project(query.OrderBy(company => company.Code).Skip((pageNumber - 1) * size).Take(size))
            .ToListAsync(cancellationToken);
        return Ok(new OrganizationPage<CompanyDto>(items, total, pageNumber, size));
    }

    [HttpGet("{id:guid}"), HasPermission("Company.View")]
    public async Task<ActionResult<CompanyDto>> Get(Guid id, CancellationToken cancellationToken)
    {
        var company = await Project(db.Companies.AsNoTracking().Where(x => x.Id == id)).SingleOrDefaultAsync(cancellationToken);
        return company is null ? NotFound() : Ok(company);
    }

    [HttpPost, HasPermission("Company.Create")]
    public async Task<ActionResult<CompanyDto>> Create([FromBody] CompanyRequest request, CancellationToken cancellationToken)
    {
        var code = OrganizationRules.Code(request.Code, "code");
        var name = OrganizationRules.RequiredText(request.Name, "name", 200);
        if (await db.Companies.IgnoreQueryFilters().AnyAsync(x => x.Code == code && !x.IsDeleted, cancellationToken))
        {
            throw OrganizationRules.Invalid("code", MessageKeys.CodeExists);
        }

        var (countryCode, currencyCode) = await ResolveReferenceAsync(request, cancellationToken);
        var company = new Company(
            code, name,
            OrganizationRules.OptionalText(request.LegalName, "legalName", 300),
            OrganizationRules.OptionalText(request.TaxRegistrationNumber, "taxRegistrationNumber", 100),
            OrganizationRules.OptionalText(request.VatNumber, "vatNumber", 100),
            OrganizationRules.OptionalText(request.Address, "address", 1000),
            countryCode, currencyCode,
            OrganizationRules.OptionalText(request.ContactName, "contactName", 200),
            OrganizationRules.OptionalText(request.ContactEmail, "contactEmail", 320),
            OrganizationRules.OptionalText(request.ContactPhone, "contactPhone", 50),
            request.IsActive);

        db.Companies.Add(company);
        db.AllowCompanyCreation = true;
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        finally
        {
            db.AllowCompanyCreation = false;
        }

        return CreatedAtAction(nameof(Get), new { id = company.Id, version = "1.0" }, Map(company, request.CountryId, request.BaseCurrencyId));
    }

    [HttpPut("{id:guid}"), HasPermission("Company.Edit")]
    public async Task<ActionResult<CompanyDto>> Update(Guid id, [FromBody] CompanyRequest request, CancellationToken cancellationToken)
    {
        var company = await db.Companies.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (company is null) return NotFound();

        var code = OrganizationRules.Code(request.Code, "code");
        var name = OrganizationRules.RequiredText(request.Name, "name", 200);
        if (await db.Companies.IgnoreQueryFilters().AnyAsync(x => x.Code == code && x.Id != id && !x.IsDeleted, cancellationToken))
        {
            throw OrganizationRules.Invalid("code", MessageKeys.CodeExists);
        }

        var (countryCode, currencyCode) = await ResolveReferenceAsync(request, cancellationToken);
        company.UpdateDetails(
            code, name,
            OrganizationRules.OptionalText(request.LegalName, "legalName", 300),
            OrganizationRules.OptionalText(request.TaxRegistrationNumber, "taxRegistrationNumber", 100),
            OrganizationRules.OptionalText(request.VatNumber, "vatNumber", 100),
            OrganizationRules.OptionalText(request.Address, "address", 1000),
            countryCode, currencyCode,
            OrganizationRules.OptionalText(request.ContactName, "contactName", 200),
            OrganizationRules.OptionalText(request.ContactEmail, "contactEmail", 320),
            OrganizationRules.OptionalText(request.ContactPhone, "contactPhone", 50),
            request.IsActive);
        await db.SaveChangesAsync(cancellationToken);
        return Ok(Map(company, request.CountryId, request.BaseCurrencyId));
    }

    [HttpDelete("{id:guid}"), HasPermission("Company.Edit")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken cancellationToken)
    {
        var company = await db.Companies.SingleOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (company is null) return NotFound();
        company.SetActive(false);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    /// <summary>Company rows as DTOs, with the country and currency ids looked up from their codes so forms can pre-fill.</summary>
    private IQueryable<CompanyDto> Project(IQueryable<Company> companies) => companies.Select(company => new CompanyDto(
        company.Id, company.Code, company.Name, company.LegalName, company.TaxRegistrationNumber, company.VatNumber, company.Address,
        company.CountryCode, company.BaseCurrencyCode, company.ContactName, company.ContactEmail, company.ContactPhone, company.IsActive,
        db.Countries.Where(country => country.Code == company.CountryCode).Select(country => (Guid?)country.Id).FirstOrDefault(),
        db.Currencies.Where(currency => currency.Code == company.BaseCurrencyCode).Select(currency => (Guid?)currency.Id).FirstOrDefault()));

    private static CompanyDto Map(Company company, Guid? countryId, Guid? currencyId) => new(
        company.Id, company.Code, company.Name, company.LegalName, company.TaxRegistrationNumber, company.VatNumber, company.Address,
        company.CountryCode, company.BaseCurrencyCode, company.ContactName, company.ContactEmail, company.ContactPhone, company.IsActive,
        countryId, currencyId);

    private async Task<(string? CountryCode, string? CurrencyCode)> ResolveReferenceAsync(CompanyRequest request, CancellationToken cancellationToken)
    {
        string? countryCode = null;
        string? currencyCode = null;
        if (request.CountryId is { } countryId)
        {
            countryCode = await db.Countries.AsNoTracking()
                .Where(country => country.Id == countryId && country.IsActive)
                .Select(country => country.Code)
                .SingleOrDefaultAsync(cancellationToken)
                ?? throw OrganizationRules.Invalid("countryId", MessageKeys.InvalidValue);
        }

        if (request.BaseCurrencyId is { } currencyId)
        {
            currencyCode = await db.Currencies.AsNoTracking()
                .Where(currency => currency.Id == currencyId && currency.IsActive)
                .Select(currency => currency.Code)
                .SingleOrDefaultAsync(cancellationToken)
                ?? throw OrganizationRules.Invalid("baseCurrencyId", MessageKeys.InvalidValue);
        }

        return (countryCode, currencyCode);
    }
}
