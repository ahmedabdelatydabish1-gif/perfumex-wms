using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Application.QuickCreate;
using PerfumexWms.Application.Reference;
using PerfumexWms.Application.Validation;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Creates a manufacturer from the minimal quick-create fields.</summary>
public sealed class ManufacturerQuickCreator(AppDbContext db) : IQuickCreator<QuickCreateManufacturerRequest>
{
    public async Task<DuplicateCheckResult> CheckDuplicateAsync(string? code, string? name, CancellationToken cancellationToken = default)
    {
        var normalizedCode = code?.Trim().ToUpperInvariant();
        var normalizedName = name?.Trim();

        if (!string.IsNullOrEmpty(normalizedCode))
        {
            var byCode = await db.Manufacturers.AsNoTracking()
                .Where(m => m.Code == normalizedCode)
                .Select(m => (Guid?)m.Id)
                .FirstOrDefaultAsync(cancellationToken);
            if (byCode is { } codeId)
            {
                return new DuplicateCheckResult(true, "code", codeId);
            }
        }

        if (!string.IsNullOrEmpty(normalizedName))
        {
            var byName = await db.Manufacturers.AsNoTracking()
                .Where(m => m.Name == normalizedName)
                .Select(m => (Guid?)m.Id)
                .FirstOrDefaultAsync(cancellationToken);
            if (byName is { } nameId)
            {
                return new DuplicateCheckResult(true, "name", nameId);
            }
        }

        return new DuplicateCheckResult(false, null, null);
    }

    public async Task<LookupItem> CreateAsync(QuickCreateManufacturerRequest request, CancellationToken cancellationToken = default)
    {
        var code = RequireText(request.Code, "code", 50).ToUpperInvariant();
        var name = RequireText(request.Name, "name", 200);

        var duplicate = await CheckDuplicateAsync(code, name, cancellationToken);
        if (duplicate.Exists)
        {
            throw duplicate.Field == "name" ? BusinessRuleErrors.NameExists() : BusinessRuleErrors.CodeExists();
        }

        var manufacturer = new Manufacturer(
            code: code,
            name: name,
            nameAr: request.NameAr,
            countryCode: request.CountryCode);

        db.Manufacturers.Add(manufacturer);
        await db.SaveChangesAsync(cancellationToken);

        return new LookupItem(
            manufacturer.Id,
            manufacturer.Code,
            LookupDisplay.Pick(manufacturer.NameAr, manufacturer.Name, manufacturer.Code),
            manufacturer.NameAr,
            manufacturer.Name,
            manufacturer.CountryCode,
            manufacturer.IsActive,
            new Dictionary<string, object?>
            {
                ["countryCode"] = manufacturer.CountryCode,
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
