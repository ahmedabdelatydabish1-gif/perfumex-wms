namespace PerfumexWms.Application.Insights;

/// <summary>
/// Phase 7 tier B insights (tasks20 T193-T202, T210). Every number comes from the warehouse's own records; where a part is simulated
/// it says so in Mode. Insights propose; scans raise cards for a person; nothing is changed automatically.
/// </summary>
public interface IInsightsService
{
    Task<IReadOnlyList<SupplierRiskDto>> SupplierRiskAsync(int days, CancellationToken ct = default);
    Task<IReadOnlyList<MovementHeatDto>> MovementHeatAsync(Guid warehouseId, int days, CancellationToken ct = default);
    Task<IReadOnlyList<MinLevelProposalDto>> MinLevelProposalsAsync(Guid warehouseId, int days, CancellationToken ct = default);
    Task<IReadOnlyList<TransferSuggestionDto>> TransferSuggestionsAsync(CancellationToken ct = default);
    Task<IReadOnlyList<SensorReadingDto>> SimulateReadingsAsync(Guid warehouseId, CancellationToken ct = default);
    Task<IReadOnlyList<SensorReadingDto>> ReadingsAsync(Guid warehouseId, int hours, CancellationToken ct = default);
    Task<ScanResultDto> SilentLossScanAsync(Guid warehouseId, CancellationToken ct = default);
    Task<ScanResultDto> SlowStockScanAsync(Guid warehouseId, int days, CancellationToken ct = default);
    Task<IReadOnlyList<HeatExpiryDto>> HeatAdjustedExpiryAsync(Guid warehouseId, CancellationToken ct = default);
    Task<ForecastDto> ForecastAsync(Guid warehouseId, int weeks, CancellationToken ct = default);
    Task<TrackingDto> TrackShipmentAsync(Guid shipmentId, CancellationToken ct = default);
}

public sealed record SupplierRiskDto(Guid SupplierId, string SupplierName, int Receipts, decimal LateRate, decimal ShortRate, decimal QcRejectRate, decimal Score, string Band, string Basis);
public sealed record MovementHeatDto(Guid LocationId, string LocationCode, int Movements, decimal Quantity);
public sealed record MinLevelProposalDto(Guid ItemId, string Sku, decimal? CurrentMin, decimal ProposedMin, decimal AvgDailyDemand, int LeadTimeDays, decimal SafetyStock, string Basis);
public sealed record TransferSuggestionDto(Guid ItemId, string Sku, Guid FromWarehouseId, string FromWarehouse, Guid ToWarehouseId, string ToWarehouse, decimal Quantity, string Reason);
public sealed record SensorReadingDto(Guid Id, Guid WarehouseId, Guid? ZoneId, string SensorType, decimal Value, string Unit, DateTime RecordedAt, string Mode);
public sealed record ScanResultDto(string Scan, int Findings, IReadOnlyList<Guid> CardIds, IReadOnlyList<string> Notes);
public sealed record HeatExpiryDto(Guid BatchId, string BatchNumber, string Sku, DateTime ExpiryDate, DateTime AdjustedExpiry, decimal AvgTemperature, string Mode);
public sealed record ForecastDayDto(string Weekday, decimal AvgLines, decimal AvgUnits, decimal PickHoursNeeded);
public sealed record ForecastDto(Guid WarehouseId, int Weeks, decimal? PicksPerHour, IReadOnlyList<ForecastDayDto> Days, string Basis);
public sealed record TrackingStepDto(string Status, DateTime At, bool Reached);
public sealed record TrackingDto(Guid ShipmentId, string ShipmentNumber, string Mode, DateTime? Eta, IReadOnlyList<TrackingStepDto> Steps);
