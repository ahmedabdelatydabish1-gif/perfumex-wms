namespace PerfumexWms.Application.MasterData;

public sealed record ItemDto(Guid Id, string Sku, string NameEn, string? NameAr, string? Description,
    Guid CategoryId, string? CategoryName, Guid? BrandId, string? BrandName, Guid? ManufacturerId,
    string? ManufacturerName, Guid ProductTypeId, string? ProductTypeName, Guid BaseUomId, string? BaseUomCode,
    Guid TrackingMethodId, string? TrackingMethodName, decimal? WeightKg, decimal? LengthCm, decimal? WidthCm,
    decimal? HeightCm, decimal? TemperatureMin, decimal? TemperatureMax, decimal? HumidityMin,
    decimal? HumidityMax, string? StorageType, decimal? MinStock, decimal? MaxStock,
    decimal? ReorderPoint, decimal? SafetyStock, string Status, string? Barcode, string? Size,
    string? Concentration, bool IsDraft);

public sealed record CreateItemRequest(string Sku, string NameEn, string? NameAr, string? Description,
    Guid CategoryId, Guid? BrandId, Guid? ManufacturerId, Guid ProductTypeId, Guid BaseUomId,
    Guid TrackingMethodId, decimal? WeightKg, decimal? LengthCm, decimal? WidthCm, decimal? HeightCm,
    decimal? TemperatureMin, decimal? TemperatureMax, decimal? HumidityMin, decimal? HumidityMax,
    string? StorageType, decimal? MinStock, decimal? MaxStock, decimal? ReorderPoint,
    decimal? SafetyStock, string? Barcode, string? Size, string? Concentration, bool IsDraft = false);
public sealed record UpdateItemRequest(string NameEn, string? NameAr, string? Description,
    Guid CategoryId, Guid? BrandId, Guid? ManufacturerId, Guid ProductTypeId, Guid BaseUomId,
    Guid TrackingMethodId, decimal? WeightKg, decimal? LengthCm, decimal? WidthCm, decimal? HeightCm,
    decimal? TemperatureMin, decimal? TemperatureMax, decimal? HumidityMin, decimal? HumidityMax,
    string? StorageType, decimal? MinStock, decimal? MaxStock, decimal? ReorderPoint,
    decimal? SafetyStock, string? Barcode, string? Size, string? Concentration, bool IsDraft = false);
public sealed record ItemStatusRequest(string Status, string? Reason);
public sealed record ItemStatusHistoryDto(Guid Id, string OldStatus, string NewStatus, string? Reason, string? ChangedByUser, DateTime ChangedAt);
public sealed record VariantDto(Guid Id, Guid ItemId, string VariantSku, string? Size, string? Concentration,
    string? Gender, string? PackagingType, string? Barcode, decimal? WeightKg, decimal? LengthCm,
    decimal? WidthCm, decimal? HeightCm, string Status);
public sealed record CreateVariantRequest(string VariantSku, string? Size, string? Concentration,
    string? Gender, string? PackagingType, string? Barcode, decimal? WeightKg, decimal? LengthCm,
    decimal? WidthCm, decimal? HeightCm);
public sealed record UpdateVariantRequest(string? Size, string? Concentration, string? Gender,
    string? PackagingType, string? Barcode, decimal? WeightKg, decimal? LengthCm,
    decimal? WidthCm, decimal? HeightCm, string Status);
public sealed record FragranceAttributeDto(Guid Id, Guid ItemId, string Family, string? TopNotes,
    string? MiddleNotes, string? BaseNotes, string? Season, string? Occasion, string? Description);
public sealed record FragranceAttributeRequest(string Family, string? TopNotes, string? MiddleNotes,
    string? BaseNotes, string? Season, string? Occasion, string? Description);
public sealed record CosmeticsAttributeDto(Guid Id, Guid ItemId, string? Ingredients, string? SkinType,
    string? Shade, int? PaoMonths, string? RegulatoryDocuments, string? Description);
public sealed record CosmeticsAttributeRequest(string? Ingredients, string? SkinType, string? Shade,
    int? PaoMonths, string? RegulatoryDocuments, string? Description);
public sealed record ProductConditionDto(Guid Id, string Code, string NameEn, string? NameAr,
    bool IsSellable, bool IsQcRequired, string DefaultStockStatus, string AllowedOperations,
    int SortOrder, bool IsActive);
public sealed record ProductConditionRequest(string Code, string NameEn, string? NameAr,
    bool IsSellable, bool IsQcRequired, string DefaultStockStatus, string? AllowedOperations,
    int SortOrder, bool IsActive = true);
public sealed record GiftSetComponentRequest(Guid ItemId, Guid? VariantId, decimal Quantity, string? Notes);
public sealed record GiftSetDto(Guid Id, string BundleSku, string NameEn, string? NameAr, string Type,
    string? PackagingMaterials, string? AssemblyMethod, string? Barcode, string Status,
    IReadOnlyList<GiftSetComponentDto> Components);
public sealed record GiftSetComponentDto(Guid Id, Guid ItemId, string ItemSku, string ItemName,
    Guid? VariantId, string? VariantSku, decimal Quantity, string? Notes);
public sealed record GiftSetRequest(string BundleSku, string NameEn, string? NameAr, string Type,
    string? PackagingMaterials, string? AssemblyMethod, string? Barcode, string Status,
    IReadOnlyList<GiftSetComponentRequest> Components);
public sealed record CustomerDto(Guid Id, string Code, string NameEn, string? NameAr, string? ContactName,
    string? ContactEmail, string? ContactPhone, string? Address, string? CountryCode, string? City,
    string Type, string? DeliveryPreferences, int MinimumRemainingShelfLifeDays, string Status);
public sealed record CustomerRequest(string Code, string NameEn, string? NameAr, string? ContactName,
    string? ContactEmail, string? ContactPhone, string? Address, string? CountryCode, string? City,
    string Type, string? DeliveryPreferences, int MinimumRemainingShelfLifeDays, string Status);
public sealed record QuickCreateCustomerRequest(string Code, string NameEn, string? NameAr, string? ContactPhone, string? CountryCode, string? City, string? Type, int? MinimumRemainingShelfLifeDays);

