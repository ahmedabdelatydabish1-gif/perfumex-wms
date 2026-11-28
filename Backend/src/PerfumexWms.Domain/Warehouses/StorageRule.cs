using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Warehouses;

public sealed class StorageRule : BaseEntity
{
    private StorageRule()
    {
    }
    public StorageRule(string code, string name, string storageType, string? hazardClass = null, decimal? minTemperature = null, decimal? maxTemperature = null, decimal? minHumidity = null, decimal? maxHumidity = null, bool lightProtection = false)
    {
        Code = code.Trim();
        Name = name.Trim();
        StorageType = storageType.Trim();
        HazardClass = hazardClass?.Trim();
        MinTemperature = minTemperature;
        MaxTemperature = maxTemperature;
        MinHumidity = minHumidity;
        MaxHumidity = maxHumidity;
        RequiresLightProtection = lightProtection;
        IsActive = true;
    }
    public string Code { get; private set; } = string.Empty; public string Name { get; private set; } = string.Empty; public string StorageType { get; private set; } = string.Empty; public string? HazardClass
    {
        get; private set;
    }
    public decimal? MinTemperature
    {
        get; private set;
    }
    public decimal? MaxTemperature
    {
        get; private set;
    }
    public decimal? MinHumidity
    {
        get; private set;
    }
    public decimal? MaxHumidity
    {
        get; private set;
    }
    public bool RequiresLightProtection
    {
        get; private set;
    }
    public bool IsActive
    {
        get; private set;
    }
}
