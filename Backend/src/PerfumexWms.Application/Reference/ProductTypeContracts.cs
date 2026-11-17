namespace PerfumexWms.Application.Reference;

public sealed record ProductTypeDto(
    Guid Id,
    string Code,
    string Name,
    string? NameAr,
    string? Description,
    bool IsActive);

public sealed record TrackingMethodDto(
    Guid Id,
    string Code,
    string Name,
    string? NameAr,
    bool RequiresBatch,
    bool RequiresExpiry,
    bool RequiresSerial,
    string? Description,
    bool IsActive);
