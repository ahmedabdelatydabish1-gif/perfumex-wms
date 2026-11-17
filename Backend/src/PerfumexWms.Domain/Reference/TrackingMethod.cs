using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Reference;

/// <summary>
/// Managed tracking methods (Normal, Batch, Batch+Expiry, Serial, Batch+Serial).
/// Dictates mandatory inventory identification and validation rules.
/// </summary>
public sealed class TrackingMethod : BaseEntity
{
    private TrackingMethod() { }

    public TrackingMethod(
        string code,
        string name,
        string? nameAr = null,
        bool requiresBatch = false,
        bool requiresExpiry = false,
        bool requiresSerial = false,
        string? description = null,
        bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));

        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        RequiresBatch = requiresBatch;
        RequiresExpiry = requiresExpiry;
        RequiresSerial = requiresSerial;
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? NameAr { get; private set; }
    public bool RequiresBatch { get; private set; }
    public bool RequiresExpiry { get; private set; }
    public bool RequiresExpiryDate => RequiresExpiry;
    public bool RequiresSerial { get; private set; }
    public string? Description { get; private set; }
    public bool IsActive { get; private set; } = true;

    public void Update(string name, string? nameAr, bool requiresBatch, bool requiresExpiry, bool requiresSerial, string? description, bool isActive)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));
        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        RequiresBatch = requiresBatch;
        RequiresExpiry = requiresExpiry;
        RequiresSerial = requiresSerial;
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
        IsActive = isActive;
    }
}
