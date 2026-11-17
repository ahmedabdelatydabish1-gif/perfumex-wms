using System.ComponentModel.DataAnnotations;

namespace PerfumexWms.Application.Outbound;

public record PackingOrderDto(
    Guid Id,
    string PackingOrderNumber,
    Guid SalesOrderId,
    string SalesOrderNumber,
    Guid WarehouseId,
    string? PackingStation,
    string Status,
    int TotalPackages,
    decimal TotalWeight,
    DateTimeOffset? CompletedAt,
    IReadOnlyCollection<PackageDto> Packages);

public record PackageDto(
    Guid Id,
    Guid PackingOrderId,
    string PackageBarcode,
    Guid? PackageTypeId,
    string? PackageTypeCode,
    decimal GrossWeight,
    decimal EstimatedWeight,
    string Status,
    IReadOnlyCollection<PackageContentDto> Contents);

public record PackageContentDto(
    Guid Id,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    decimal Quantity,
    Guid? BatchId,
    string? BatchNumber);

public record CreatePackageRequest(
    [Required] Guid PackingOrderId,
    Guid? PackageTypeId,
    decimal EstimatedWeight);

public record PackItemScanRequest(
    [Required] Guid PackageId,
    [Required] string ScannedBarcode,
    [Range(0.0001, double.MaxValue)] decimal Quantity,
    string? ScannedBatchNumber = null);

public record SealPackageRequest(
    [Required] Guid PackageId,
    [Range(0.0001, double.MaxValue)] decimal ActualWeight);

public record SuggestPackageTypeRequest(
    [Required] IReadOnlyCollection<Guid> ItemIds,
    decimal TotalWeight,
    bool ContainsFragile);

public record PackageTypeSuggestionDto(
    Guid PackageTypeId,
    string Code,
    string Name,
    decimal MaxWeight,
    bool IsFragileSuitable,
    string RecommendationReason);

public record KittingTemplateDto(
    Guid Id,
    string TemplateCode,
    string Name,
    Guid OutputItemId,
    string OutputItemSku,
    string OutputItemName,
    Guid OutputUomId,
    string OutputUomName,
    string? AssemblyInstructions,
    bool IsActive,
    IReadOnlyCollection<KittingComponentDto> Components);

public record KittingComponentDto(
    Guid Id,
    Guid ComponentItemId,
    string ComponentItemSku,
    string ComponentItemName,
    decimal Quantity,
    Guid ComponentUomId,
    string ComponentUomName,
    string? Notes);

public record ExecuteKittingSessionRequest(
    [Required] Guid KittingTemplateId,
    [Required] Guid WarehouseId,
    [Required] Guid SourceLocationId,
    [Required] Guid TargetLocationId,
    [Range(0.0001, double.MaxValue)] decimal QuantityToProduce,
    string? KitBarcode = null);

public record KittingSessionDto(
    Guid Id,
    string SessionNumber,
    Guid KittingTemplateId,
    string KitBarcode,
    decimal QuantityToProduce,
    decimal QuantityProduced,
    string Status,
    DateTimeOffset? CompletedAt);
