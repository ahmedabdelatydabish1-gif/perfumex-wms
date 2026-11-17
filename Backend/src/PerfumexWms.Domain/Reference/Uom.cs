using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Reference;

/// <summary>
/// Unit of Measure (e.g. Piece, Carton, Pallet, Liter, Milliliter, Kilogram, Gram).
/// Core reference data used in items, inventory balances, and packaging definitions.
/// </summary>
public sealed class Uom : BaseEntity
{
    private Uom() { }

    public Uom(
        string code,
        string name,
        string? nameAr = null,
        string? symbol = null,
        string category = "Quantity",
        int decimalPlaces = 0,
        bool isActive = true)
    {
        if (string.IsNullOrWhiteSpace(code)) throw new ArgumentException("Code is required.", nameof(code));
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));
        if (decimalPlaces is < 0 or > 4) throw new ArgumentOutOfRangeException(nameof(decimalPlaces));

        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        Symbol = string.IsNullOrWhiteSpace(symbol) ? null : symbol.Trim();
        Category = string.IsNullOrWhiteSpace(category) ? "Quantity" : category.Trim();
        DecimalPlaces = decimalPlaces;
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string NameEn => Name;
    public string? NameAr { get; private set; }
    public string? Symbol { get; private set; }
    public string Category { get; private set; } = "Quantity";
    public int DecimalPlaces { get; private set; } = 0;
    public bool IsActive { get; private set; } = true;

    public void Update(
        string name,
        string? nameAr,
        string? symbol,
        string category,
        int decimalPlaces,
        bool isActive)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Name is required.", nameof(name));
        if (decimalPlaces is < 0 or > 4) throw new ArgumentOutOfRangeException(nameof(decimalPlaces));

        Name = name.Trim();
        NameAr = string.IsNullOrWhiteSpace(nameAr) ? null : nameAr.Trim();
        Symbol = string.IsNullOrWhiteSpace(symbol) ? null : symbol.Trim();
        Category = string.IsNullOrWhiteSpace(category) ? "Quantity" : category.Trim();
        DecimalPlaces = decimalPlaces;
        IsActive = isActive;
    }

    public void Deactivate() => IsActive = false;
    public void Activate() => IsActive = true;
}
