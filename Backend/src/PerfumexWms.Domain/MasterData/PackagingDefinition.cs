using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Reference;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Packaging layer definition for an item (e.g. Level 1 Unit, Level 2 Box, Level 3 Carton, Level 4 Pallet).
/// Holds physical dimensions, gross/net weight, barcodes (EAN-13, ITF-14, GS1-128) and stacking constraints.
/// </summary>
public sealed class PackagingDefinition : BaseEntity
{
    private PackagingDefinition() { }

    public PackagingDefinition(
        Guid itemId,
        Guid uomId,
        int level,
        string levelName,
        decimal quantityInBaseUom,
        string? barcode = null,
        string? barcodeType = null,
        decimal? lengthCm = null,
        decimal? widthCm = null,
        decimal? heightCm = null,
        decimal? grossWeightKg = null,
        decimal? netWeightKg = null,
        int? maxStacking = null,
        bool isActive = true)
    {
        if (itemId == Guid.Empty) throw new ArgumentException("ItemId is required.", nameof(itemId));
        if (uomId == Guid.Empty) throw new ArgumentException("UomId is required.", nameof(uomId));
        if (level < 1) throw new ArgumentException("Packaging level must be >= 1.", nameof(level));
        if (quantityInBaseUom <= 0) throw new ArgumentException("QuantityInBaseUom must be > 0.", nameof(quantityInBaseUom));

        ItemId = itemId;
        UomId = uomId;
        Level = level;
        LevelName = string.IsNullOrWhiteSpace(levelName) ? $"Level {level}" : levelName.Trim();
        QuantityInBaseUom = quantityInBaseUom;
        Barcode = string.IsNullOrWhiteSpace(barcode) ? null : barcode.Trim();
        BarcodeType = string.IsNullOrWhiteSpace(barcodeType) ? null : barcodeType.Trim().ToUpperInvariant();
        LengthCm = lengthCm;
        WidthCm = widthCm;
        HeightCm = heightCm;
        GrossWeightKg = grossWeightKg;
        NetWeightKg = netWeightKg;
        MaxStacking = maxStacking;
        IsActive = isActive;
    }

    public Guid ItemId { get; private set; }
    public Guid UomId { get; private set; }
    public Uom? Uom { get; private set; }

    /// <summary>Hierarchy level (1=Unit, 2=Inner Box, 3=Outer Carton, 4=Pallet).</summary>
    public int Level { get; private set; }
    public string LevelName { get; private set; } = string.Empty;
    public decimal QuantityInBaseUom { get; private set; }

    public string? Barcode { get; private set; }
    public string? BarcodeType { get; private set; }

    public decimal? LengthCm { get; private set; }
    public decimal? WidthCm { get; private set; }
    public decimal? HeightCm { get; private set; }
    public decimal? GrossWeightKg { get; private set; }
    public decimal? NetWeightKg { get; private set; }
    public int? MaxStacking { get; private set; }
    public bool IsActive { get; private set; } = true;

    public void Update(
        Guid uomId,
        int level,
        string levelName,
        decimal quantityInBaseUom,
        string? barcode,
        string? barcodeType,
        decimal? lengthCm,
        decimal? widthCm,
        decimal? heightCm,
        decimal? grossWeightKg,
        decimal? netWeightKg,
        int? maxStacking,
        bool isActive)
    {
        if (uomId == Guid.Empty) throw new ArgumentException("UomId is required.", nameof(uomId));
        if (level < 1) throw new ArgumentException("Packaging level must be >= 1.", nameof(level));
        if (quantityInBaseUom <= 0) throw new ArgumentException("QuantityInBaseUom must be > 0.", nameof(quantityInBaseUom));

        UomId = uomId;
        Level = level;
        LevelName = string.IsNullOrWhiteSpace(levelName) ? $"Level {level}" : levelName.Trim();
        QuantityInBaseUom = quantityInBaseUom;
        Barcode = string.IsNullOrWhiteSpace(barcode) ? null : barcode.Trim();
        BarcodeType = string.IsNullOrWhiteSpace(barcodeType) ? null : barcodeType.Trim().ToUpperInvariant();
        LengthCm = lengthCm;
        WidthCm = widthCm;
        HeightCm = heightCm;
        GrossWeightKg = grossWeightKg;
        NetWeightKg = netWeightKg;
        MaxStacking = maxStacking;
        IsActive = isActive;
    }

    public void Deactivate() => IsActive = false;
    public void Activate() => IsActive = true;
}
