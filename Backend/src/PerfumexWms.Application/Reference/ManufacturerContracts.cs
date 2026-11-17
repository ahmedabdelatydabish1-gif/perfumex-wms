namespace PerfumexWms.Application.Reference;

public sealed record ManufacturerDto(
    Guid Id,
    string Code,
    string Name,
    string? NameAr,
    string? CountryCode,
    string? Website,
    string? ContactEmail,
    string? ContactPhone,
    string? Description,
    bool IsActive);

public sealed record CreateManufacturerRequest(
    string Code,
    string Name,
    string? NameAr = null,
    string? CountryCode = null,
    string? Website = null,
    string? ContactEmail = null,
    string? ContactPhone = null,
    string? Description = null);

public sealed record UpdateManufacturerRequest(
    string Name,
    string? NameAr = null,
    string? CountryCode = null,
    string? Website = null,
    string? ContactEmail = null,
    string? ContactPhone = null,
    string? Description = null,
    bool IsActive = true);

public sealed record QuickCreateManufacturerRequest(
    string Code,
    string Name,
    string? NameAr = null,
    string? CountryCode = null);
