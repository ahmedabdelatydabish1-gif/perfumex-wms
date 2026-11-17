using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Warehouses;

public sealed class Bin : BaseEntity
{
    private Bin() { }

    public Bin(Guid shelfId, string code, int position, decimal? maxWeight = null, bool isActive = true)
    {
        ShelfId = shelfId;
        Code = code.Trim();
        Position = position;
        MaxWeight = maxWeight;
        IsActive = isActive;
    }

    public Guid ShelfId { get; private set; }
    public Shelf Shelf { get; private set; } = null!;
    public string Code { get; private set; } = string.Empty;
    public int Position { get; private set; }
    public decimal? MaxWeight { get; private set; }
    public bool IsActive { get; private set; } = true;

    public ICollection<Location> Locations { get; private set; } = new List<Location>();

    public void Update(int position, decimal? maxWeight, bool isActive)
    {
        Position = position;
        MaxWeight = maxWeight;
        IsActive = isActive;
    }
}
