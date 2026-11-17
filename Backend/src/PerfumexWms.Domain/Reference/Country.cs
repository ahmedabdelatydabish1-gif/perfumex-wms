using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Reference;

/// <summary>A country, used for company addresses. Seeded reference data.</summary>
public sealed class Country : BaseEntity
{
    private Country() { }

    public Country(string code, string name, string? nameAr = null, bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(code) || code.Trim().Length != 2) throw new ArgumentException("Country code must be two letters.", nameof(code));
        if (string.IsNullOrWhiteSpace(name) || name.Length > 200) throw new ArgumentException("Name is required and must not exceed 200 characters.", nameof(name));
        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        NameAr = nameAr?.Trim();
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? NameAr { get; private set; }
    public bool IsActive { get; private set; } = true;
}
