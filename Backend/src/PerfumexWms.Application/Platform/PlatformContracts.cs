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
    string YearPattern,
    string ResetFrequency,
    DateTime? LastResetDate,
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

public record BackupPolicySummaryDto(
    Guid Id,
    string BackupType,
    string Frequency,
    int RetentionDays,
    bool IsEncrypted,
    bool HasDestination);

public record BackupExecutionSummaryDto(
    Guid Id,
    string BackupType,
    DateTime StartedAt,
    DateTime? CompletedAt,
    long SizeBytes,
    string Status,
    string VerificationResult);

public record BackupOverviewDto(
    int PolicyCount,
    int RecentSuccessfulExecutions,
    BackupExecutionSummaryDto? LatestExecution,
    IReadOnlyList<BackupPolicySummaryDto> Policies,
    IReadOnlyList<BackupExecutionSummaryDto> RecentExecutions);
