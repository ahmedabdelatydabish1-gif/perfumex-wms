using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Warehouses;

public sealed class LocationCapacityRule : BaseEntity
{
    private LocationCapacityRule() { }
    public LocationCapacityRule(Guid locationId, decimal capacity, decimal? maxWeight = null, decimal alertThresholdPercent = 85m)
    {
        if (capacity <= 0 || maxWeight < 0 || alertThresholdPercent is < 0 or > 100) throw new ArgumentOutOfRangeException(nameof(capacity));
        LocationId = locationId; Capacity = capacity; MaxWeight = maxWeight; AlertThresholdPercent = alertThresholdPercent;
    }
    public Guid LocationId { get; private set; }
    public Location Location { get; private set; } = null!;
    public decimal Capacity { get; private set; }
    public decimal? MaxWeight { get; private set; }
    public decimal AlertThresholdPercent { get; private set; }
    public bool IsActive { get; private set; } = true;
}
