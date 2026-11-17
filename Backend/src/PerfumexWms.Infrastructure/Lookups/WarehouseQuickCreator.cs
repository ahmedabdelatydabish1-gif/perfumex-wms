using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Application.QuickCreate;
using PerfumexWms.Application.Validation;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>Creates a warehouse from the minimal quick-create fields. Permission is checked by the controller attributes.</summary>
public sealed class WarehouseQuickCreator(AppDbContext db, ICurrentUser currentUser, IActiveCompanyResolver companies)
    : IQuickCreator<QuickCreateWarehouseRequest>
{
    private const string DefaultType = "General";

    public async Task<DuplicateCheckResult> CheckDuplicateAsync(string? code, string? name, CancellationToken cancellationToken = default)
    {
        var companyId = await companies.ResolveAsync(cancellationToken);
        var normalizedCode = code?.Trim();
        var normalizedName = name?.Trim();

        if (!string.IsNullOrEmpty(normalizedCode))
        {
            var byCode = await db.Warehouses.AsNoTracking()
                .Where(w => w.CompanyId == companyId && w.Code == normalizedCode)
                .Select(w => (Guid?)w.Id)
                .FirstOrDefaultAsync(cancellationToken);
            if (byCode is { } codeId)
            {
                return new DuplicateCheckResult(true, "code", codeId);
            }
        }

        if (!string.IsNullOrEmpty(normalizedName))
        {
            var byName = await db.Warehouses.AsNoTracking()
                .Where(w => w.CompanyId == companyId && w.Name == normalizedName)
                .Select(w => (Guid?)w.Id)
                .FirstOrDefaultAsync(cancellationToken);
            if (byName is { } nameId)
            {
                return new DuplicateCheckResult(true, "name", nameId);
            }
        }

        return new DuplicateCheckResult(false, null, null);
    }

    public async Task<LookupItem> CreateAsync(QuickCreateWarehouseRequest request, CancellationToken cancellationToken = default)
    {
        var code = RequireText(request.Code, "code", 50);
        var name = RequireText(request.Name, "name", 200);
        var type = string.IsNullOrWhiteSpace(request.Type) ? DefaultType : RequireText(request.Type, "type", 50);

        var companyId = await companies.ResolveAsync(cancellationToken);
        var branchId = await ResolveBranchAsync(request.BranchId, companyId, cancellationToken);

        var duplicate = await CheckDuplicateAsync(code, name, cancellationToken);
        if (duplicate.Exists)
        {
            throw duplicate.Field == "name" ? BusinessRuleErrors.NameExists() : BusinessRuleErrors.CodeExists();
        }

        var warehouse = new Warehouse(companyId, branchId, code, name, type);
        db.Warehouses.Add(warehouse);
        await db.SaveChangesAsync(cancellationToken);

        return new LookupItem(
            warehouse.Id,
            warehouse.Code,
            warehouse.Name,
            null,
            warehouse.Name,
            warehouse.Type,
            warehouse.IsActive,
            new Dictionary<string, object?> { ["type"] = warehouse.Type, ["branchId"] = warehouse.BranchId });
    }

    private async Task<Guid> ResolveBranchAsync(Guid? requested, Guid companyId, CancellationToken cancellationToken)
    {
        Guid? branchId = requested;
        if (branchId is null && Guid.TryParse(currentUser.UserId, out var userId))
        {
            branchId = await db.UserDefaults.AsNoTracking()
                .Where(d => d.UserId == userId && d.DefaultCompanyId == companyId)
                .Select(d => d.DefaultBranchId)
                .FirstOrDefaultAsync(cancellationToken);
        }

        if (branchId is null)
        {
            throw new ValidationAppException([new FieldError("branchId", MessageKeys.Required, MessageKeys.Required)]);
        }

        if (!currentUser.CompanyBranchScopes.Contains((companyId, branchId.Value)))
        {
            throw new ValidationAppException([new FieldError("branchId", MessageKeys.BranchNotInScope, MessageKeys.BranchNotInScope)]);
        }

        return branchId.Value;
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
