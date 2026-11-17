using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

public static class BarcodeTypes
{
    public const string Item = "Item";
    public const string Variant = "Variant";
    public const string Carton = "Carton";
    public const string Pallet = "Pallet"; // SSCC
    public const string Batch = "Batch";
    public const string Serial = "Serial";
    public const string Location = "Location";
    public const string Package = "Package";
    public const string Shipment = "Shipment";

    public static readonly IReadOnlyList<string> All =
    [
        Item, Variant, Carton, Pallet, Batch, Serial, Location, Package, Shipment
    ];
}

public static class BarcodeSources
{
    public const string Manufacturer = "Manufacturer";
    public const string Supplier = "Supplier";
    public const string Internal = "Internal";
}

/// <summary>
/// Barcode representation across WMS: items, variants, cartons, pallets, locations, batches, and serials.
/// Supports multiple barcodes per entity (Manufacturer, Supplier, Internal) and deactivation without deleting history.
/// </summary>
public sealed class Barcode : BaseEntity
{
    private Barcode() { }

    public Barcode(
        string value,
        string type,
        string linkedEntityType,
        Guid linkedEntityId,
        string source = BarcodeSources.Internal,
        string status = "Active",
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(value)) throw new ArgumentException("Barcode value is required.", nameof(value));
        if (string.IsNullOrWhiteSpace(type)) throw new ArgumentException("Barcode type is required.", nameof(type));
        if (string.IsNullOrWhiteSpace(linkedEntityType)) throw new ArgumentException("Linked entity type is required.", nameof(linkedEntityType));

        Value = value.Trim();
        Type = type.Trim();
        LinkedEntityType = linkedEntityType.Trim();
        LinkedEntityId = linkedEntityId;
        Source = string.IsNullOrWhiteSpace(source) ? BarcodeSources.Internal : source.Trim();
        Status = string.IsNullOrWhiteSpace(status) ? "Active" : status.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
    }

    public string Value { get; private set; } = string.Empty;
    public string Type { get; private set; } = BarcodeTypes.Item;
    public string LinkedEntityType { get; private set; } = "Item";
    public Guid LinkedEntityId { get; private set; }
    public string Source { get; private set; } = BarcodeSources.Internal;
    public string Status { get; private set; } = "Active";
    public string? Notes { get; private set; }

    public void Deactivate(string? reason = null)
    {
        Status = "Inactive";
        if (!string.IsNullOrWhiteSpace(reason))
        {
            Notes = string.IsNullOrWhiteSpace(Notes) ? reason : $"{Notes} | Deactivated: {reason}";
        }
    }

    public void Activate()
    {
        Status = "Active";
    }
}
