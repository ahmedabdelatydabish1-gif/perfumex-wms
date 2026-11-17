using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Warehouses;
public sealed class LocationOccupancySnapshot : BaseEntity
{
 private LocationOccupancySnapshot() { }
 public LocationOccupancySnapshot(Guid locationId, decimal usedCapacity, decimal? capacity, decimal usedWeight, string status, DateTime? capturedAt = null)
 { LocationId=locationId; UsedCapacity=usedCapacity; Capacity=capacity; UsedWeight=usedWeight; Status=status.Trim(); CapturedAt=capturedAt ?? DateTime.UtcNow; }
 public Guid LocationId {get;private set;} public decimal UsedCapacity {get;private set;} public decimal? Capacity {get;private set;} public decimal UsedWeight {get;private set;} public string Status {get;private set;}=string.Empty; public DateTime CapturedAt {get;private set;}
}
