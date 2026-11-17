using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Warehouses;

namespace PerfumexWms.Domain.Inventory;

/// <summary>
/// Replenishment Rule definition for forward picking faces and storage locations (P7-34).
/// Strategies: MinMax, FixedQuantity, DemandBased, PickFace, Scheduled, Emergency.
/// </summary>
public sealed class ReplenishmentRule : BaseEntity
{
    private ReplenishmentRule() { }

    public ReplenishmentRule(
        Guid warehouseId,
        Guid destinationLocationId,
        Guid itemId,
        string strategy,
        decimal minQuantity,
        decimal maxQuantity,
        decimal replenishQuantity,
        Guid? productVariantId = null,
        Guid? sourceZoneId = null,
        Guid? sourceLocationId = null,
        int priority = 1,
        bool isActive = true,
        string? notes = null)
    {
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse is required.", nameof(warehouseId));
        if (destinationLocationId == Guid.Empty) throw new ArgumentException("Destination location is required.", nameof(destinationLocationId));
        if (itemId == Guid.Empty) throw new ArgumentException("Item is required.", nameof(itemId));
        if (string.IsNullOrWhiteSpace(strategy)) throw new ArgumentException("Strategy is required.", nameof(strategy));

        WarehouseId = warehouseId;
        DestinationLocationId = destinationLocationId;
        ItemId = itemId;
        ProductVariantId = productVariantId;
        Strategy = strategy.Trim();
        MinQuantity = minQuantity;
        MaxQuantity = maxQuantity;
        ReplenishQuantity = replenishQuantity;
        SourceZoneId = sourceZoneId;
        SourceLocationId = sourceLocationId;
        Priority = priority;
        IsActive = isActive;
        Notes = notes?.Trim();
    }

    public Guid WarehouseId { get; private set; }
    public Warehouse Warehouse { get; private set; } = null!;

    public Guid DestinationLocationId { get; private set; }
    public Location DestinationLocation { get; private set; } = null!;

    public Guid ItemId { get; private set; }
    public Item Item { get; private set; } = null!;

    public Guid? ProductVariantId { get; private set; }
    public ProductVariant? ProductVariant { get; private set; }

    public string Strategy { get; private set; } = "MinMax"; // MinMax, FixedQuantity, DemandBased, PickFace, Scheduled, Emergency
    public decimal MinQuantity { get; private set; }
    public decimal MaxQuantity { get; private set; }
    public decimal ReplenishQuantity { get; private set; }

    public Guid? SourceZoneId { get; private set; }
    public Zone? SourceZone { get; private set; }

    public Guid? SourceLocationId { get; private set; }
    public Location? SourceLocation { get; private set; }

    public int Priority { get; private set; } = 1;
    public bool IsActive { get; private set; } = true;
    public string? Notes { get; private set; }

    public void Update(
        string strategy,
        decimal minQuantity,
        decimal maxQuantity,
        decimal replenishQuantity,
        Guid? sourceZoneId,
        Guid? sourceLocationId,
        int priority,
        bool isActive,
        string? notes)
    {
        Strategy = strategy.Trim();
        MinQuantity = minQuantity;
        MaxQuantity = maxQuantity;
        ReplenishQuantity = replenishQuantity;
        SourceZoneId = sourceZoneId;
        SourceLocationId = sourceLocationId;
        Priority = priority;
        IsActive = isActive;
        Notes = notes?.Trim();
    }
}
