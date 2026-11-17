using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Application.MasterData;
using PerfumexWms.Application.QuickCreate;
using PerfumexWms.Application.Validation;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Creates a brand from the minimal quick-create fields.</summary>
public sealed class BrandQuickCreator(AppDbContext db) : IQuickCreator<QuickCreateBrandRequest>
{
    public async Task<DuplicateCheckResult> CheckDuplicateAsync(string? code, string? name, CancellationToken cancellationToken = default)
    {
        var normalizedCode = code?.Trim().ToUpperInvariant();
        var normalizedName = name?.Trim();

        if (!string.IsNullOrEmpty(normalizedCode))
        {
            var byCode = await db.Brands.AsNoTracking()
                .Where(b => b.Code == normalizedCode)
                .Select(b => (Guid?)b.Id)
                .FirstOrDefaultAsync(cancellationToken);
            if (byCode is { } codeId)
            {
                return new DuplicateCheckResult(true, "code", codeId);
            }
        }

        if (!string.IsNullOrEmpty(normalizedName))
        {
            var byName = await db.Brands.AsNoTracking()
                .Where(b => b.Name == normalizedName)
                .Select(b => (Guid?)b.Id)
                .FirstOrDefaultAsync(cancellationToken);
            if (byName is { } nameId)
            {
                return new DuplicateCheckResult(true, "name", nameId);
            }
        }

        return new DuplicateCheckResult(false, null, null);
    }

    public async Task<LookupItem> CreateAsync(QuickCreateBrandRequest request, CancellationToken cancellationToken = default)
    {
        var code = RequireText(request.Code, "code", 50).ToUpperInvariant();
        var name = RequireText(request.Name, "name", 200);

        var duplicate = await CheckDuplicateAsync(code, name, cancellationToken);
        if (duplicate.Exists)
        {
            throw duplicate.Field == "name" ? BusinessRuleErrors.NameExists() : BusinessRuleErrors.CodeExists();
        }

        var brand = new Brand(
            code: code,
            name: name,
            nameAr: request.NameAr,
            countryCode: request.CountryCode,
            manufacturerId: request.ManufacturerId);

        db.Brands.Add(brand);
        await db.SaveChangesAsync(cancellationToken);

        return new LookupItem(
            brand.Id,
            brand.Code,
            LookupDisplay.Pick(brand.NameAr, brand.Name, brand.Code),
            brand.NameAr,
            brand.Name,
            brand.CountryCode,
            brand.IsActive,
            new Dictionary<string, object?>
            {
                ["countryCode"] = brand.CountryCode,
                ["manufacturerId"] = brand.ManufacturerId,
            });
    }

    private static string RequireText(string? value, string field, int maxLength)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            throw new ValidationAppException([new FieldError(field, MessageKeys.Required, MessageKeys.Required)]);
        }

        if (trimmed.Length > maxLength)
        {
            throw new ValidationAppException([new FieldError(field, MessageKeys.MaxLength, MessageKeys.MaxLength)]);
        }

        return trimmed;
    }
}
