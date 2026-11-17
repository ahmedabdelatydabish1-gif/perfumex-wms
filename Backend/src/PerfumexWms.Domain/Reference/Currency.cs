using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Reference;

/// <summary>A currency (ISO 4217 code), used as a company's base currency. Seeded reference data.</summary>
public sealed class Currency : BaseEntity
{
    private Currency() { }

    public Currency(string code, string name, string? nameAr = null, string? symbol = null, int decimalPlaces = 2, bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(code) || code.Trim().Length != 3) throw new ArgumentException("Currency code must be three letters.", nameof(code));
        if (string.IsNullOrWhiteSpace(name) || name.Length > 200) throw new ArgumentException("Name is required and must not exceed 200 characters.", nameof(name));
        if (decimalPlaces is < 0 or > 4) throw new ArgumentOutOfRangeException(nameof(decimalPlaces));
        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        NameAr = nameAr?.Trim();
        Symbol = symbol?.Trim();
        DecimalPlaces = decimalPlaces;
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? NameAr { get; private set; }
    public string? Symbol { get; private set; }
    public int DecimalPlaces { get; private set; } = 2;
    public bool IsActive { get; private set; } = true;
}
