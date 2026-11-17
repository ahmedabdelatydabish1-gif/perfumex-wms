namespace PerfumexWms.Application.Platform;

public interface IConfigurationManagementService
{
    Task<IReadOnlyList<ConfigSettingDto>> GetSettingsHierarchyAsync(string key, Guid? companyId, Guid? warehouseId, CancellationToken ct = default);
    Task<string> GetEffectiveValueAsync(string key, Guid? companyId = null, Guid? warehouseId = null, CancellationToken ct = default);
    Task SaveSettingAsync(UpdateSettingRequest request, CancellationToken ct = default);
}
