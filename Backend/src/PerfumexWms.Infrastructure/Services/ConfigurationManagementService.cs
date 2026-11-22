using System.Globalization;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Platform;
using PerfumexWms.Domain.Platform;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class ConfigurationManagementService(AppDbContext db) : IConfigurationManagementService
{
    public async Task<IReadOnlyList<ConfigSettingDto>> GetSettingsHierarchyAsync(string key, Guid? companyId, Guid? warehouseId, CancellationToken ct = default)
    {
        var settings = await db.ConfigSettings
            .AsNoTracking()
            .Where(s => s.Key == key)
            .ToListAsync(ct);

        return settings.Select(s => new ConfigSettingDto(
            s.Id,
            s.Key,
            s.Value,
            s.ScopeLevel,
            s.ScopeId,
            s.Description,
            s.ScopeLevel)).ToList();
    }

    public async Task<string> GetEffectiveValueAsync(string key, Guid? companyId = null, Guid? warehouseId = null, CancellationToken ct = default)
    {
        // Hierarchy: Warehouse -> Company -> System
        if (warehouseId.HasValue)
        {
            var whSetting = await db.ConfigSettings.FirstOrDefaultAsync(s => s.Key == key && s.ScopeLevel == "Warehouse" && s.ScopeId == warehouseId, ct);
            if (whSetting != null) return whSetting.Value;
        }

        if (companyId.HasValue)
        {
            var compSetting = await db.ConfigSettings.FirstOrDefaultAsync(s => s.Key == key && s.ScopeLevel == "Company" && s.ScopeId == companyId, ct);
            if (compSetting != null) return compSetting.Value;
        }

        var sysSetting = await db.ConfigSettings.FirstOrDefaultAsync(s => s.Key == key && s.ScopeLevel == "System", ct);
        return sysSetting?.Value ?? string.Empty;
    }

    public async Task SaveSettingAsync(UpdateSettingRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Key) || request.Key.Trim().Length > 128)
            throw new ArgumentException("Setting key is required and must not exceed 128 characters.");
        if (request.Value is null || request.Value.Length > 4000)
            throw new ArgumentException("Setting value is required and must not exceed 4000 characters.");

        var key = request.Key.Trim();
        var value = NormalizeKnownValue(key, request.Value);

        if (string.IsNullOrWhiteSpace(request.ScopeLevel))
            throw new ArgumentException("Setting scope is required.");

        var scope = request.ScopeLevel.Trim().ToLowerInvariant() switch
        {
            "system" => "System",
            "company" => "Company",
            "branch" => "Branch",
            "warehouse" => "Warehouse",
            "item" => "Item",
            _ => throw new ArgumentException("Unsupported settings scope.")
        };
        if (scope == "System" && request.ScopeId.HasValue)
            throw new ArgumentException("System settings must not include a scope ID.");
        if (scope != "System" && !request.ScopeId.HasValue)
            throw new ArgumentException("A scope ID is required for company, branch, warehouse, and item settings.");

        var existing = await db.ConfigSettings
            .FirstOrDefaultAsync(s => s.Key == key && s.ScopeLevel == scope && s.ScopeId == request.ScopeId, ct);

        if (existing == null)
        {
            db.ConfigSettings.Add(new ConfigSetting
            {
                Key = key,
                Value = value,
                ScopeLevel = scope,
                ScopeId = request.ScopeId,
                Description = (request.Description ?? string.Empty).Trim(),
                EffectiveFrom = DateTime.UtcNow
            });
        }
        else
        {
            existing.Value = value;
            existing.Description = (request.Description ?? string.Empty).Trim();
            existing.EffectiveFrom = DateTime.UtcNow;
        }

        await db.SaveChangesAsync(ct);
    }

    private static string NormalizeKnownValue(string key, string rawValue)
    {
        var value = rawValue.Trim();
        if (key.Equals("Inventory.FEFO.EnforceStrictly", StringComparison.OrdinalIgnoreCase))
        {
            if (!bool.TryParse(value, out var enabled))
                throw new ArgumentException("Inventory.FEFO.EnforceStrictly must be true or false.");
            return enabled ? "true" : "false";
        }

        if (key.Equals("PerfumeOps.DecantingMaxLossPercent", StringComparison.OrdinalIgnoreCase))
        {
            const NumberStyles styles = NumberStyles.AllowLeadingSign | NumberStyles.AllowDecimalPoint;
            if (!decimal.TryParse(value, styles, CultureInfo.InvariantCulture, out var percent)
                || percent < 0 || percent > 100 || decimal.Round(percent, 2) != percent)
                throw new ArgumentException("PerfumeOps.DecantingMaxLossPercent must be between 0 and 100 with at most two decimal places.");
            return percent.ToString("0.##", CultureInfo.InvariantCulture);
        }

        return value;
    }
}
