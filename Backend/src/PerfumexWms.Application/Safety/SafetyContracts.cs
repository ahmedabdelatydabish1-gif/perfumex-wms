namespace PerfumexWms.Application.Safety;

public record CreateHseRuleRequest(
    string RuleCode,
    string Title,
    string Description,
    string HazardClassification,
    decimal MaxAllowedQuantityLiters,
    string RequiredPpe
);

public record ReportSafetyIncidentRequest(
    Guid LocationId,
    string IncidentType,
    string Severity,
    string Description,
    string CorrectiveAction
);
