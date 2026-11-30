using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Reference;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Master catalog item (SKU).
/// Tracks classification, manufacturer, brand, UOM, dimensions, storage limits, and tracking methods.
/// </summary>
public sealed class Item : BaseEntity
{
    private Item() { }

    public Item(
        string sku,
        string nameEn,
        string? nameAr,
        string? description,
        Guid categoryId,
        Guid? brandId,
        Guid? manufacturerId,
        Guid productTypeId,
        Guid baseUomId,
        Guid trackingMethodId,
        decimal? weightKg = null,
        decimal? lengthCm = null,
        decimal? widthCm = null,
        decimal? heightCm = null,
        decimal? tempMin = null,
        decimal? tempMax = null,
        decimal? humidityMin = null,
        decimal? humidityMax = null,
        string? storageType = null,
        decimal? minStock = null,
        decimal? maxStock = null,
        decimal? reorderPoint = null,
        decimal? safetyStock = null,
        string status = "Active",
        string? barcode = null,
        string? size = null,
        string? concentration = null,
        bool isDraft = false)
    {
        if (string.IsNullOrWhiteSpace(sku)) throw new ArgumentException("SKU is required.", nameof(sku));
        if (string.IsNullOrWhiteSpace(nameEn)) throw new ArgumentException("English name is required.", nameof(nameEn));

        Sku = sku.Trim().ToUpperInvariant();
        NameEn = nameEn.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        CategoryId = categoryId;
        BrandId = brandId;
        ManufacturerId = manufacturerId;
        ProductTypeId = productTypeId;
        BaseUomId = baseUomId;
        TrackingMethodId = trackingMethodId;
        WeightKg = weightKg;
        LengthCm = lengthCm;
        WidthCm = widthCm;
        HeightCm = heightCm;
        TemperatureMin = tempMin;
        TemperatureMax = tempMax;
        HumidityMin = humidityMin;
        HumidityMax = humidityMax;
        StorageType = string.IsNullOrWhiteSpace(storageType) ? null : storageType.Trim();
        MinStock = minStock;
        MaxStock = maxStock;
        ReorderPoint = reorderPoint;
        SafetyStock = safetyStock;
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
        Barcode = string.IsNullOrWhiteSpace(barcode) ? null : barcode.Trim().ToUpperInvariant();
        Size = string.IsNullOrWhiteSpace(size) ? null : size.Trim();
        Concentration = string.IsNullOrWhiteSpace(concentration) ? null : concentration.Trim();
        IsDraft = isDraft;
    }

    public string Sku { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string? NameAr { get; private set; }
    public string? Description { get; private set; }

    public Guid CategoryId { get; private set; }
    public ItemCategory? Category { get; private set; }

    public Guid? BrandId { get; private set; }
    public Brand? Brand { get; private set; }

    public Guid? ManufacturerId { get; private set; }
    public Manufacturer? Manufacturer { get; private set; }

    public Guid ProductTypeId { get; private set; }
    public ProductType? ProductType { get; private set; }

    public Guid BaseUomId { get; private set; }
    public Uom? BaseUom { get; private set; }

    public Guid TrackingMethodId { get; private set; }
    public TrackingMethod? TrackingMethod { get; private set; }

    // Physical dimensions & storage
    public decimal? WeightKg { get; private set; }
    public decimal? LengthCm { get; private set; }
    public decimal? WidthCm { get; private set; }
    public decimal? HeightCm { get; private set; }
    public decimal? TemperatureMin { get; private set; }
    public decimal? TemperatureMax { get; private set; }
    public decimal? HumidityMin { get; private set; }
    public decimal? HumidityMax { get; private set; }
    public string? StorageType { get; private set; }

    // Stock thresholds
    public decimal? MinStock { get; private set; }
    public decimal? MaxStock { get; private set; }
    public decimal? ReorderPoint { get; private set; }
    public decimal? SafetyStock { get; private set; }

    public string Status { get; private set; } = "Active";
    public string? Barcode { get; private set; }

    /// <summary>Selling price per base unit in the sales currency (tasks20 T122); a sales order line without its own price takes it. Null: no list price.</summary>
    public decimal? ListPrice { get; private set; }

    /// <summary>Storage flags of the item file (tasks20 T135, F25). Flammable is set by a person from the safety data sheet
    /// (CLAUDE.md rule 5: dangerous-goods classification is never decided automatically).</summary>
    public bool IsFragile { get; private set; }
    public bool IsFlammable { get; private set; }
    /// <summary>Shelf life from manufacture in days; null when the item does not expire.</summary>
    public int? ShelfLifeDays { get; private set; }

    public void SetStorageFlags(bool isFragile, bool isFlammable, int? shelfLifeDays)
    {
        if (shelfLifeDays is <= 0) throw new ArgumentOutOfRangeException(nameof(shelfLifeDays), "Shelf life must be more than 0 days.");
        IsFragile = isFragile;
        IsFlammable = isFlammable;
        ShelfLifeDays = shelfLifeDays;
    }

    /// <summary>
    /// Dangerous-goods data copied by a person from the safety data sheet (tasks20 T173, rule 5): UN number (e.g. UN1266), class
    /// (e.g. 3), packing group (I, II, III) and the SDS document. Never derived by the system; null means "not given by the SDS yet".
    /// </summary>
    public string? UnNumber { get; private set; }
    public string? DgClass { get; private set; }
    public string? PackingGroup { get; private set; }
    public Guid? SdsDocumentId { get; private set; }
    public string? DgRecordedBy { get; private set; }

    public void SetDangerousGoods(string? unNumber, string? dgClass, string? packingGroup, Guid? sdsDocumentId, string recordedBy)
    {
        unNumber = string.IsNullOrWhiteSpace(unNumber) ? null : unNumber.Trim().ToUpperInvariant();
        if (unNumber != null && !System.Text.RegularExpressions.Regex.IsMatch(unNumber, @"^UN\d{4}$"))
            throw new ArgumentException("A UN number is UN and four digits.", nameof(unNumber));
        if (packingGroup is not (null or "" or "I" or "II" or "III"))
            throw new ArgumentException("The packing group is I, II or III.", nameof(packingGroup));
        if (unNumber != null && sdsDocumentId == null)
            throw new ArgumentException("A UN number needs the safety data sheet it comes from.", nameof(sdsDocumentId));
        UnNumber = unNumber;
        DgClass = string.IsNullOrWhiteSpace(dgClass) ? null : dgClass.Trim();
        PackingGroup = string.IsNullOrWhiteSpace(packingGroup) ? null : packingGroup;
        SdsDocumentId = sdsDocumentId;
        DgRecordedBy = recordedBy;
    }

    public void SetListPrice(decimal? listPrice)
    {
        if (listPrice is < 0) throw new ArgumentOutOfRangeException(nameof(listPrice), "The list price cannot be negative.");
        ListPrice = listPrice is null ? null : Math.Round(listPrice.Value, 2, MidpointRounding.AwayFromZero);
    }
    public string? Size { get; private set; }
    public string? Concentration { get; private set; }
    public bool IsDraft { get; private set; }

    // Navigation collections
    public ICollection<ProductVariant> Variants { get; private set; } = new List<ProductVariant>();
    public ICollection<ItemStatusHistory> StatusHistory { get; private set; } = new List<ItemStatusHistory>();
    public ICollection<ItemUomConversion> UomConversions { get; private set; } = new List<ItemUomConversion>();
    public ICollection<PackagingDefinition> PackagingDefinitions { get; private set; } = new List<PackagingDefinition>();
    public FragranceAttribute? FragranceAttributes { get; private set; }
    public CosmeticsAttribute? CosmeticsAttributes { get; private set; }

    public void Update(
        string nameEn,
        string? nameAr,
        string? description,
        Guid categoryId,
        Guid? brandId,
        Guid? manufacturerId,
        Guid productTypeId,
        Guid baseUomId,
        Guid trackingMethodId,
        decimal? weightKg,
        decimal? lengthCm,
        decimal? widthCm,
        decimal? heightCm,
        decimal? tempMin,
        decimal? tempMax,
        decimal? humidityMin,
        decimal? humidityMax,
        string? storageType,
        decimal? minStock,
        decimal? maxStock,
        decimal? reorderPoint,
        decimal? safetyStock,
        string? barcode,
        string? size,
        string? concentration,
        bool isDraft)
    {
        if (string.IsNullOrWhiteSpace(nameEn)) throw new ArgumentException("English name is required.", nameof(nameEn));

        NameEn = nameEn.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        CategoryId = categoryId;
        BrandId = brandId;
        ManufacturerId = manufacturerId;
        ProductTypeId = productTypeId;
        BaseUomId = baseUomId;
        TrackingMethodId = trackingMethodId;
        WeightKg = weightKg;
        LengthCm = lengthCm;
        WidthCm = widthCm;
        HeightCm = heightCm;
        TemperatureMin = tempMin;
        TemperatureMax = tempMax;
        HumidityMin = humidityMin;
        HumidityMax = humidityMax;
        StorageType = string.IsNullOrWhiteSpace(storageType) ? null : storageType.Trim();
        MinStock = minStock;
        MaxStock = maxStock;
        ReorderPoint = reorderPoint;
        SafetyStock = safetyStock;
        Barcode = string.IsNullOrWhiteSpace(barcode) ? null : barcode.Trim().ToUpperInvariant();
        Size = string.IsNullOrWhiteSpace(size) ? null : size.Trim();
        Concentration = string.IsNullOrWhiteSpace(concentration) ? null : concentration.Trim();
        IsDraft = isDraft;
    }

    public void ChangeStatus(string newStatus, string? reason, string? changedByUser)
    {
        if (string.IsNullOrWhiteSpace(newStatus)) throw new ArgumentException("Status is required.", nameof(newStatus));
        if (Status == newStatus) return;

        var history = new ItemStatusHistory(Id, Status, newStatus, reason, changedByUser);
        StatusHistory.Add(history);
        Status = newStatus.Trim();
    }

    public void Deactivate(string? reason, string? changedByUser) => ChangeStatus("Inactive", reason, changedByUser);
    public void Activate(string? reason, string? changedByUser) => ChangeStatus("Active", reason, changedByUser);
    public void Publish() => IsDraft = false;
}
