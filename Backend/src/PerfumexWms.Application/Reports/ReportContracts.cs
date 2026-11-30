namespace PerfumexWms.Application.Reports;

public record ReportFilterDto(
    DateTime? StartDate = null,
    DateTime? EndDate = null,
    Guid? WarehouseId = null,
    Guid? BrandId = null,
    string? Sku = null,
    string? BatchNumber = null,
    Guid? SupplierId = null,
    string? Status = null,
    string? Condition = null,
    int Page = 1,
    int PageSize = 50);

public record InventoryReportRowDto(
    Guid ItemId,
    string Sku,
    string ItemName,
    string BrandName,
    string CategoryName,
    string WarehouseName,
    string LocationCode,
    string? BatchNumber,
    string? SerialNumber,
    string Status,
    string Condition,
    decimal OnHandQuantity,
    decimal ReservedQuantity,
    decimal AvailableQuantity,
    string Uom);

public record InventoryAgingReportRowDto(
    string Sku,
    string ItemName,
    string BatchNumber,
    DateTime? ExpiryDate,
    int DaysUntilExpiry,
    decimal Quantity,
    string WarehouseName,
    string RiskLevel);

public record BrandAuthenticityReportRowDto(
    string BrandName,
    string CountryOfOrigin,
    int TotalItems,
    int? VerifiedBatches,
    int? SuspiciousItems,
    int? MissingDocumentsCount);

public record InboundReportRowDto(
    string AsnNumber,
    string GrnNumber,
    string SupplierName,
    DateTime ReceivedDate,
    decimal ExpectedQty,
    decimal ReceivedQty,
    decimal VarianceQty,
    string? QcStatus,
    decimal VariancePercent);

public record OutboundReportRowDto(
    string OrderNumber,
    string CustomerName,
    DateTime OrderDate,
    string FulfillmentStatus,
    int OrderedLines,
    int? PickedLines,
    int? ShortPickedLines,
    DateTime? DispatchedAt);

public record TransferReportRowDto(
    string TransferNumber,
    string SourceWarehouse,
    string DestinationWarehouse,
    string Status,
    decimal TotalQuantity,
    decimal VarianceQuantity,
    DateTime CreatedAt);

public record PerfumeOpsReportRowDto(
    string OperationType,
    string ReferenceNumber,
    string SourceSku,
    decimal SourceQuantity,
    decimal OutputQuantity,
    decimal LossQuantity,
    decimal LossPercentage,
    DateTime ExecutedAt);

public record WarehouseReportRowDto(
    string WarehouseName,
    int TotalLocations,
    int OccupiedLocations,
    decimal UtilizationPercentage,
    decimal? TemperatureAvg,
    decimal? HumidityAvg,
    int? ActiveExceptions);

public record CountingReportRowDto(
    string CountNumber,
    string WarehouseName,
    string CountType,
    int TotalItemsCounted,
    int DiscrepancyCount,
    decimal InventoryAccuracyRate,
    DateTime CompletedAt);

public record LaborReportRowDto(
    string EmployeeName,
    int? TasksCompleted,
    double? TotalHoursWorked,
    double? AverageTaskMinutes,
    decimal? AccuracyRate,
    int? OverdueTasks);

/// <summary>
/// tasks20 T240: null means "not calculated" (no definition and source yet); v1 returned fixed numbers here. The ten BRD KPIs with
/// their definitions are GET /api/v1/kpis/brd.
/// </summary>
public record KpiSummaryDto(
    decimal? InventoryAccuracyRate,
    decimal? ReceivingAccuracyRate,
    decimal? PickingAccuracyRate,
    decimal? OrderFulfillmentRate,
    double? AveragePutawayMinutes,
    double? OrderCycleTimeHours,
    decimal? SpaceUtilizationRate,
    decimal? TaskCompletionRate,
    decimal? SupplierOnTimeDeliveryRate,
    decimal? QcPassRate,
    decimal? DecantingYieldRate,
    decimal? DamageRate,
    decimal? ReturnRate);

public record ReportExportRequest(
    string ReportType,
    string Format, // CSV only; PDF is produced by browser print
    ReportFilterDto Filter);
