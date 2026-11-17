using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Reference;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Per-SKU conversion factor between two units of measure (e.g. 1 Carton = 60 Pieces).
/// No global default is assumed; each SKU must have an explicit conversion configured.
/// Modifications are blocked once stock ledger movements exist.
/// </summary>
public sealed class ItemUomConversion : BaseEntity
{
    private ItemUomConversion() { }

    public ItemUomConversion(
        Guid itemId,
        Guid fromUomId,
        Guid toUomId,
        decimal conversionFactor,
        string? notes = null,
        bool isActive = true)
    {
        if (itemId == Guid.Empty) throw new ArgumentException("ItemId is required.", nameof(itemId));
        if (fromUomId == Guid.Empty) throw new ArgumentException("FromUomId is required.", nameof(fromUomId));
        if (toUomId == Guid.Empty) throw new ArgumentException("ToUomId is required.", nameof(toUomId));
        if (fromUomId == toUomId) throw new ArgumentException("FromUom and ToUom cannot be the same unit.");
        if (conversionFactor <= 0) throw new ArgumentException("ConversionFactor must be greater than zero.", nameof(conversionFactor));

        ItemId = itemId;
        FromUomId = fromUomId;
        ToUomId = toUomId;
        ConversionFactor = conversionFactor;
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        IsActive = isActive;
    }

    public Guid ItemId { get; private set; }
    public Guid FromUomId { get; private set; }
    public Uom? FromUom { get; private set; }
    public Guid ToUomId { get; private set; }
    public Uom? ToUom { get; private set; }

    /// <summary>Number of ToUom units per single FromUom unit (e.g., 60 Pieces per 1 Carton).</summary>
    public decimal ConversionFactor { get; private set; }
    public string? Notes { get; private set; }
    public bool IsActive { get; private set; } = true;

    public void Update(decimal conversionFactor, string? notes, bool isActive)
    {
        if (conversionFactor <= 0) throw new ArgumentException("ConversionFactor must be greater than zero.", nameof(conversionFactor));
        ConversionFactor = conversionFactor;
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        IsActive = isActive;
    }

    public void Deactivate() => IsActive = false;
    public void Activate() => IsActive = true;
}
