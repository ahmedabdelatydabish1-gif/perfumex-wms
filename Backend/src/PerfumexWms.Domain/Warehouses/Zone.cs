using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Warehouses;

public sealed class Zone : BaseEntity
{
    private Zone() { }

    public Zone(Guid warehouseId, string code, string name, string type, string? temperatureZone = null, string? description = null, bool isActive = true)
    {
        WarehouseId = warehouseId;
        Code = code.Trim();
        Name = name.Trim();
        Type = type.Trim();
        TemperatureZone = temperatureZone?.Trim();
        Description = description?.Trim();
        IsActive = isActive;
    }

    public Guid WarehouseId { get; private set; }
    public Warehouse Warehouse { get; private set; } = null!;
    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string Type { get; private set; } = "General"; // FastMoving, HighValue, Flammable, ColdStorage, Staging, Quarantine
    public string? TemperatureZone { get; private set; }
    public string? Description { get; private set; }
    public bool IsActive { get; private set; } = true;

    public ICollection<Aisle> Aisles { get; private set; } = new List<Aisle>();
    public ICollection<Location> Locations { get; private set; } = new List<Location>();

    public void Update(string name, string type, string? temperatureZone, string? description, bool isActive)
    {
        Name = name.Trim();
        Type = type.Trim();
        TemperatureZone = temperatureZone?.Trim();
        Description = description?.Trim();
        IsActive = isActive;
    }
}
