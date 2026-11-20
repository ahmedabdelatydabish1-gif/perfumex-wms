using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Warehouses;

public sealed class Location : BaseEntity
{
    private Location() { }

    public Location(Guid warehouseId, string code, string name, string storageType,
        Guid? zoneId = null, Guid? aisleId = null, Guid? rackId = null, Guid? shelfId = null, Guid? binId = null,
        decimal? capacity = null, decimal? maxWeight = null, decimal? minTemperature = null, decimal? maxTemperature = null,
        decimal? minHumidity = null, decimal? maxHumidity = null, string? hazardClass = null,
        bool requiresLightProtection = false, bool isActive = true)
    {
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse is required.", nameof(warehouseId));
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Location code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(storageType)) throw new ArgumentException("Storage type is required.", nameof(storageType));
        if (capacity < 0 || maxWeight < 0) throw new ArgumentOutOfRangeException(nameof(capacity), "Capacity and weight limits cannot be negative.");
        WarehouseId = warehouseId;
        ZoneId = zoneId; AisleId = aisleId; RackId = rackId; ShelfId = shelfId; BinId = binId;
        Code = code.Trim(); Name = name.Trim(); StorageType = storageType.Trim();
        Capacity = capacity; MaxWeight = maxWeight;
        MinTemperature = minTemperature; MaxTemperature = maxTemperature;
        MinHumidity = minHumidity; MaxHumidity = maxHumidity;
        HazardClass = hazardClass?.Trim(); RequiresLightProtection = requiresLightProtection; IsActive = isActive;
        Barcode = $"LOC-{Code}";
    }

    public Guid WarehouseId { get; private set; }
    public Warehouse Warehouse { get; private set; } = null!;
    public Guid? ZoneId { get; private set; }
    public Zone? Zone { get; private set; }
    public Guid? AisleId { get; private set; }
    public Aisle? Aisle { get; private set; }
    public Guid? RackId { get; private set; }
    public Rack? Rack { get; private set; }
    public Guid? ShelfId { get; private set; }
    public Shelf? Shelf { get; private set; }
    public Guid? BinId { get; private set; }
    public Bin? Bin { get; private set; }
    public LocationType Type { get; private set; } = LocationType.Storage;
    public string OccupancyStatus => Status;
    public bool IsLocked => Status == "Blocked" || Status == "Maintenance";
    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string Barcode { get; private set; } = string.Empty;
    public string StorageType { get; private set; } = "Ambient";
    public decimal? Capacity { get; private set; }
    public decimal? MaxWeight { get; private set; }
    public decimal UsedCapacity { get; private set; }
    public decimal UsedWeight { get; private set; }
    public decimal? MinTemperature { get; private set; }
    public decimal? MaxTemperature { get; private set; }
    public decimal? MinHumidity { get; private set; }
    public decimal? MaxHumidity { get; private set; }
    public string? HazardClass { get; private set; }
    public bool RequiresLightProtection { get; private set; }
    public string Status { get; private set; } = "Available"; // Available, Occupied, Blocked, Full, Maintenance
    public bool IsActive { get; private set; } = true;
    public ICollection<LocationCapacityRule> CapacityRules { get; private set; } = new List<LocationCapacityRule>();
    public ICollection<LocationBarcode> Barcodes { get; private set; } = new List<LocationBarcode>();
    public ICollection<RestrictedLocation> Restrictions { get; private set; } = new List<RestrictedLocation>();

    public decimal OccupancyPercent => Capacity is > 0 ? Math.Min(100m, UsedCapacity / Capacity.Value * 100m) : 0m;

    public void UpdateUsage(decimal usedCapacity, decimal usedWeight)
    {
        if (usedCapacity < 0 || usedWeight < 0) throw new ArgumentOutOfRangeException(nameof(usedCapacity));
        if (Capacity is { } capacity && usedCapacity > capacity) throw new InvalidOperationException("Location capacity exceeded.");
        if (MaxWeight is { } weightLimit && usedWeight > weightLimit) throw new InvalidOperationException("Location weight limit exceeded.");
        UsedCapacity = usedCapacity; UsedWeight = usedWeight;
        Status = usedCapacity == 0 ? "Available" : Capacity is { } cap && usedCapacity >= cap ? "Full" : "Occupied";
    }

    public void SetStatus(string status) => Status = status.Trim();
    public void SetActive(bool active) => IsActive = active;
    public void SetCapacity(decimal? capacity) => Capacity = capacity;
    public void SetType(LocationType type) => Type = type;
}
