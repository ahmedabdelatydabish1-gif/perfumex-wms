namespace PerfumexWms.Application.Warehouses;

/// <summary>The warehouse map: zones and their locations with occupancy. Used by the map screen and the AI tool warehouse.heatmap.</summary>
public interface IWarehouseMapService
{
    Task<List<ZoneMapDto>> GetHeatmapAsync(Guid warehouseId, CancellationToken ct = default);
}
