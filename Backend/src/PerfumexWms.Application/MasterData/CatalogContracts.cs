namespace PerfumexWms.Application.MasterData;

public sealed record ItemDto(Guid Id, string Sku, string NameEn, string? NameAr, string? Description,
    Guid CategoryId, string? CategoryName, Guid? BrandId, string? BrandName, Guid? ManufacturerId,
    string? ManufacturerName, Guid ProductTypeId, string? ProductTypeName, Guid BaseUomId, string? BaseUomCode,
    Guid TrackingMethodId, string? TrackingMethodName, decimal? WeightKg, decimal? LengthCm, decimal? WidthCm,
    decimal? HeightCm, decimal? TemperatureMin, decimal? TemperatureMax, decimal? HumidityMin,
    decimal? HumidityMax, string? StorageType, decimal? MinStock, decimal? MaxStock,
    decimal? ReorderPoint, decimal? SafetyStock, string Status, string? Barcode, string? Size,
    string? Concentration, bool IsDraft, decimal? ListPrice = null, bool IsFragile = false, bool IsFlammable = false, int? ShelfLifeDays = null,
    string? UnNumber = null, string? DgClass = null, string? PackingGroup = null, Guid? SdsDocumentId = null);

/// <summary>PUT /api/v1/items/{id}/storage-flags (tasks20 T135).</summary>
public sealed record SetItemStorageFlagsRequest(bool IsFragile, bool IsFlammable, int? ShelfLifeDays);
/// <summary>tasks20 T173: copied by a person from the safety data sheet (SdsDocumentId required with a UN number).</summary>
public sealed record SetItemDangerousGoodsRequest(string? UnNumber, string? DgClass, string? PackingGroup, Guid? SdsDocumentId);

/// <summary>PUT /api/v1/items/{id}/list-price (tasks20 T122). Null clears it.</summary>
public sealed record SetItemListPriceRequest(decimal? ListPrice);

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
    string Type, string? DeliveryPreferences, int MinimumRemainingShelfLifeDays, string Status, decimal? CreditLimit = null, decimal OutstandingBalance = 0);

/// <summary>PUT /api/v1/customers/{id}/credit (tasks20 T124): the limit (null = none) and what the customer owes now.</summary>
public sealed record SetCustomerCreditRequest(decimal? CreditLimit, decimal OutstandingBalance);
public sealed record CustomerRequest(string Code, string NameEn, string? NameAr, string? ContactName,
    string? ContactEmail, string? ContactPhone, string? Address, string? CountryCode, string? City,
    string Type, string? DeliveryPreferences, int MinimumRemainingShelfLifeDays, string Status);
public sealed record QuickCreateCustomerRequest(string Code, string NameEn, string? NameAr, string? ContactPhone, string? CountryCode, string? City, string? Type, int? MinimumRemainingShelfLifeDays);



// Phase 4 - Suppliers
public sealed record SupplierDto(Guid Id, string Code, string NameEn, string? NameAr, string Type,
    string? Address, string? CountryCode, string? Phone, string? Email, string? TaxNumber,
    string CurrencyCode, string? PaymentTermsRef, string Status, int ContactsCount, int DocumentsCount);

public sealed record SupplierContactDto(Guid Id, Guid SupplierId, string Name, string? JobTitle,
    string? Email, string? Phone, bool IsPrimary, string? Notes);

public sealed record SupplierContactRequest(string Name, string? JobTitle, string? Email, string? Phone, bool IsPrimary, string? Notes);

public sealed record SupplierRequest(string Code, string NameEn, string? NameAr, string Type,
    string? Address, string? CountryCode, string? Phone, string? Email, string? TaxNumber,
    string CurrencyCode, string? PaymentTermsRef, string Status,
    List<SupplierContactRequest>? Contacts, List<Guid>? BrandIds);

public sealed record QuickCreateSupplierRequest(string Code, string NameEn, string? NameAr,
    string? Type, string? CountryCode, string? Phone, string? TaxNumber, string? CurrencyCode);

public sealed record SupplierDocumentDto(Guid Id, Guid SupplierId, string Type, string DocumentNumber,
    DateTime? IssueDate, DateTime? ExpiryDate, string? AttachmentUrl, string ReviewStatus,
    string? ReviewedBy, DateTime? ReviewedAt, string? RejectionReason, int Version, bool IsActive);

public sealed record SupplierDocumentRequest(string Type, string DocumentNumber, DateTime? IssueDate,
    DateTime? ExpiryDate, string? AttachmentUrl);

public sealed record SupplierDocumentReviewRequest(string Action, string? Reason);

public sealed record SupplierBrandDto(Guid Id, Guid SupplierId, Guid BrandId, string BrandName, string RelationshipType, bool IsActive);

public sealed record SupplierItemDto(Guid Id, Guid SupplierId, Guid ItemId, string ItemSku, string ItemName,
    string? BrandName, string SupplierItemCode, decimal PriceReference, string CurrencyCode, decimal Moq, int LeadTimeDays, string Status);

public sealed record SupplierItemRequest(Guid ItemId, string SupplierItemCode, decimal PriceReference, string CurrencyCode, decimal Moq, int LeadTimeDays, string Status);

public sealed record SupplierPerformanceDto(Guid Id, Guid SupplierId, int PeriodYear, int PeriodMonth,
    int TotalOrders, decimal OnTimeDeliveryRate, decimal QcPassRate, decimal ReceivingAccuracyRate, DateTime CalculatedAtUtc);

// Phase 5 - Barcodes
public sealed record BarcodeDto(Guid Id, string Value, string Type, string LinkedEntityType,
    Guid LinkedEntityId, string LinkedEntityName, string Source, string Status, string? Notes, DateTime CreatedAt);

public sealed record RegisterBarcodeRequest(string Value, string Type, string LinkedEntityType,
    Guid LinkedEntityId, string Source, string? Notes);

public sealed record GenerateBarcodeRequest(string Type, string LinkedEntityType, Guid LinkedEntityId,
    string Source, string? Prefix);

public sealed record BarcodeResolveRequest(string Value);

public sealed record BarcodeResolveDto(string Value, string EntityType, Guid EntityId, string Sku,
    string Name, string? Brand, string? Size, string? Concentration, string? LocationCode,
    string? BatchNumber, string? SerialNumber, string Status);

public sealed record ScanValidationRequest(string Value, string ExpectedType, string? WorkflowStep, Guid? DocumentId);

public sealed record ScanValidationResultDto(bool IsValid, string? Message, string EntityType,
    Guid EntityId, string Sku, string Name, DateTime ScannedAtUtc, string ScannedByUser);

public sealed record BarcodeTemplateDto(Guid Id, string Code, string Name, string EntityType,
    string TemplateType, string LayoutDefinition, string SupportedFields, int DefaultWidthMm, int DefaultHeightMm, bool IsActive);

public sealed record BarcodeTemplateRequest(string Code, string Name, string EntityType,
    string TemplateType, string LayoutDefinition, string SupportedFields, int DefaultWidthMm, int DefaultHeightMm, bool IsActive);

public sealed record RenderLabelRequest(Guid? TemplateId, string Sku, string Name, string? Brand,
    string? Size, string? Batch, DateTime? Expiry, string? Serial, string? Location, string BarcodeValue, string Format = "ZPL");

public sealed record RenderLabelDto(string Format, string Content, string? PreviewDataUri);

public sealed record PrintBarcodeRequest(Guid TemplateId, string EntityType, Guid EntityId,
    int Copies, string? PrinterName, string BarcodeValue, bool IsReprint = false, string? Reason = null);

public sealed record BarcodePrintHistoryDto(Guid Id, string BarcodeValue, string EntityType,
    Guid EntityId, Guid? TemplateId, string PrintedBy, DateTime PrintedAt, bool IsReprint, string? Reason);
