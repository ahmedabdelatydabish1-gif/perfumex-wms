namespace PerfumexWms.Application.MasterData;

public sealed record ItemUomConversionDto(
    Guid Id,
    Guid ItemId,
    Guid FromUomId,
    string FromUomCode,
    string FromUomName,
    Guid ToUomId,
    string ToUomCode,
    string ToUomName,
    decimal ConversionFactor,
    string? Notes,
    bool IsActive);

public sealed record CreateItemUomConversionRequest(
    Guid FromUomId,
    Guid ToUomId,
    decimal ConversionFactor,
    string? Notes = null);

public sealed record UpdateItemUomConversionRequest(
    decimal ConversionFactor,
    string? Notes = null,
    bool IsActive = true,
    string? ApprovedProcedureToken = null);

public sealed record PackagingDefinitionDto(
    Guid Id,
    Guid ItemId,
    Guid UomId,
    string UomCode,
    string UomName,
    int Level,
    string LevelName,
    string? Barcode,
    string? BarcodeType,
    decimal QuantityInBaseUom,
    decimal? LengthCm,
    decimal? WidthCm,
    decimal? HeightCm,
    decimal? GrossWeightKg,
    decimal? NetWeightKg,
    int? MaxStacking,
    bool IsActive);

public sealed record CreatePackagingDefinitionRequest(
    Guid UomId,
    int Level,
    string LevelName,
    decimal QuantityInBaseUom,
    string? Barcode = null,
    string? BarcodeType = null,
    decimal? LengthCm = null,
    decimal? WidthCm = null,
    decimal? HeightCm = null,
    decimal? GrossWeightKg = null,
    decimal? NetWeightKg = null,
    int? MaxStacking = null);

public sealed record UpdatePackagingDefinitionRequest(
    Guid UomId,
    int Level,
    string LevelName,
    decimal QuantityInBaseUom,
    string? Barcode = null,
    string? BarcodeType = null,
    decimal? LengthCm = null,
    decimal? WidthCm = null,
    decimal? HeightCm = null,
    decimal? GrossWeightKg = null,
    decimal? NetWeightKg = null,
    int? MaxStacking = null,
    bool IsActive = true,
    string? ApprovedProcedureToken = null);

public sealed record ConvertUomRequest(
    Guid ItemId,
    Guid FromUomId,
    Guid ToUomId,
    decimal Quantity);

public sealed record ConvertUomResponse(
    decimal ConvertedQuantity,
    decimal Factor,
    string CalculationSummary);
