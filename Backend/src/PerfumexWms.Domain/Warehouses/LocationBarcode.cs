using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Warehouses;

public sealed class LocationBarcode : BaseEntity
{
    private LocationBarcode() { }
    public LocationBarcode(Guid locationId, string value, string source = "Internal")
    {
        if (string.IsNullOrWhiteSpace(value)) throw new ArgumentException("Barcode is required.", nameof(value));
        LocationId = locationId; Value = value.Trim(); Source = source.Trim(); IsActive = true;
    }
    public Guid LocationId { get; private set; }
    public Location Location { get; private set; } = null!;
    public string Value { get; private set; } = string.Empty;
    public string Source { get; private set; } = "Internal";
    public bool IsActive { get; private set; } = true;
    public void Deactivate() => IsActive = false;
}
