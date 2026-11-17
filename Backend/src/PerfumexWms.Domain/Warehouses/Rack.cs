using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Warehouses;

public sealed class Rack : BaseEntity
{
    private Rack() { }

    public Rack(Guid aisleId, string code, string name, decimal? maxWeight = null, bool isActive = true)
    {
        AisleId = aisleId;
        Code = code.Trim();
        Name = name.Trim();
        MaxWeight = maxWeight;
        IsActive = isActive;
    }

    public Guid AisleId { get; private set; }
    public Aisle Aisle { get; private set; } = null!;
    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public decimal? MaxWeight { get; private set; }
    public bool IsActive { get; private set; } = true;

    public ICollection<Shelf> Shelves { get; private set; } = new List<Shelf>();
    public ICollection<Location> Locations { get; private set; } = new List<Location>();

    public void Update(string name, decimal? maxWeight, bool isActive)
    {
        Name = name.Trim();
        MaxWeight = maxWeight;
        IsActive = isActive;
    }
}
