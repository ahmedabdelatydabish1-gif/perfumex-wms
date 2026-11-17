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
        var existing = await db.ConfigSettings
            .FirstOrDefaultAsync(s => s.Key == request.Key && s.ScopeLevel == request.ScopeLevel && s.ScopeId == request.ScopeId, ct);

        if (existing == null)
        {
            db.ConfigSettings.Add(new ConfigSetting
            {
                Key = request.Key,
                Value = request.Value,
                ScopeLevel = request.ScopeLevel,
                ScopeId = request.ScopeId,
                Description = request.Description,
                EffectiveFrom = DateTime.UtcNow
            });
        }
        else
        {
            existing.Value = request.Value;
            existing.Description = request.Description;
        }

        await db.SaveChangesAsync(ct);
    }
}
