namespace PerfumexWms.Application.Reference;

public sealed record UomDto(
    Guid Id,
    string Code,
    string Name,
    string? NameAr,
    string? Symbol,
    string Category,
    int DecimalPlaces,
    bool IsActive);

public sealed record CreateUomRequest(
    string Code,
    string Name,
    string? NameAr = null,
    string? Symbol = null,
    string Category = "Quantity",
    int DecimalPlaces = 0);

public sealed record UpdateUomRequest(
    string Name,
    string? NameAr = null,
    string? Symbol = null,
    string Category = "Quantity",
    int DecimalPlaces = 0,
    bool IsActive = true);
