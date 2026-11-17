using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Warehouses;

public sealed class Aisle : BaseEntity
{
    private Aisle() { }

    public Aisle(Guid zoneId, string code, string name, string? direction = null, bool isActive = true)
    {
        ZoneId = zoneId;
        Code = code.Trim();
        Name = name.Trim();
        Direction = direction?.Trim() ?? "Bidirectional";
        IsActive = isActive;
    }

    public Guid ZoneId { get; private set; }
    public Zone Zone { get; private set; } = null!;
    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string Direction { get; private set; } = "Bidirectional"; // NorthSouth, EastWest, OneWay
    public bool IsActive { get; private set; } = true;

    public ICollection<Rack> Racks { get; private set; } = new List<Rack>();
    public ICollection<Location> Locations { get; private set; } = new List<Location>();

    public void Update(string name, string? direction, bool isActive)
    {
        Name = name.Trim();
        Direction = direction?.Trim() ?? "Bidirectional";
        IsActive = isActive;
    }
}
