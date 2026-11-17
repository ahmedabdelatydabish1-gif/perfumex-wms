namespace PerfumexWms.Application.Returns;

public record InitiateRecallRequest(
    Guid TargetItemId,
    string BatchNumber,
    string Reason,
    string SeverityLevel
);

public record RecallStatusDto(
    Guid RecallId,
    string RecallCode,
    string BatchNumber,
    string Status,
    decimal TotalAffected,
    decimal TotalRecovered,
    decimal CompletionPercentage,
    int AffectedLocationsCount
);
