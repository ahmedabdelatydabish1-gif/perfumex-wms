using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Warehouses;

public sealed class Shelf : BaseEntity
{
    private Shelf() { }

    public Shelf(Guid rackId, string code, int levelNumber, decimal? maxWeight = null, bool isActive = true)
    {
        RackId = rackId;
        Code = code.Trim();
        LevelNumber = levelNumber;
        MaxWeight = maxWeight;
        IsActive = isActive;
    }

    public Guid RackId { get; private set; }
    public Rack Rack { get; private set; } = null!;
    public string Code { get; private set; } = string.Empty;
    public int LevelNumber { get; private set; }
    public decimal? MaxWeight { get; private set; }
    public bool IsActive { get; private set; } = true;

    public ICollection<Bin> Bins { get; private set; } = new List<Bin>();
    public ICollection<Location> Locations { get; private set; } = new List<Location>();

    public void Update(int levelNumber, decimal? maxWeight, bool isActive)
    {
        LevelNumber = levelNumber;
        MaxWeight = maxWeight;
        IsActive = isActive;
    }
}
