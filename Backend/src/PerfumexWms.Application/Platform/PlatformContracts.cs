namespace PerfumexWms.Application.Platform;

public record ConfigSettingDto(
    Guid Id,
    string Key,
    string Value,
    string ScopeLevel,
    Guid? ScopeId,
    string Description,
    string InheritedFrom);

public record UpdateSettingRequest(
    string Key,
    string Value,
    string ScopeLevel,
    Guid? ScopeId,
    string Description);

public record NumberingSequenceDto(
    Guid Id,
    string EntityName,
    string Prefix,
    string Suffix,
    long CurrentValue,
    int PaddingLength,
    string SampleNextNumber);

public record GenerateNumberResponse(string GeneratedNumber);

public record GlobalSearchResultDto(
    string EntityType,
    string Identifier,
    string Title,
    string Subtitle,
    string Url);

public record SystemHealthOverviewDto(
    string Status,
    DateTime CheckedAt,
    IReadOnlyList<ComponentHealthDto> Components);

public record ComponentHealthDto(
    string Component,
    string Status,
    long LatencyMs,
    string Details);
