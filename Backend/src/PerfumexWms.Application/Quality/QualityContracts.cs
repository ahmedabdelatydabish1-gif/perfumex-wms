namespace PerfumexWms.Application.Quality;

public record CreateTemplateRequest(
    string Code,
    string Name,
    string TargetType,
    string Version,
    DateTime EffectiveDate,
    Guid? TargetCategoryId = null,
    Guid? TargetBrandId = null,
    string? Notes = null,
    List<CreateChecklistRequest>? Checklists = null,
    List<CreateSamplingRuleRequest>? SamplingRules = null);

public record CreateChecklistRequest(
    string SectionName,
    int DisplayOrder,
    List<CreateChecklistItemRequest> Items);

public record CreateChecklistItemRequest(
    string CheckpointName,
    string? Description,
    bool IsMandatory,
    bool EvidenceRequired,
    string ResultType = "PassFail");

public record CreateSamplingRuleRequest(
    string Strategy,
    decimal ParameterValue,
    int MinSampleSize = 1,
    int? MaxSampleSize = null,
    string? Notes = null);

public record QcInspectionTemplateDto(
    Guid Id,
    string Code,
    string Name,
    string TargetType,
    string Version,
    DateTime EffectiveDate,
    Guid? TargetCategoryId,
    Guid? TargetBrandId,
    string ApprovalStatus,
    string? Notes,
    List<QcChecklistDto> Checklists,
    List<QcSamplingRuleDto> SamplingRules);

public record QcChecklistDto(
    Guid Id,
    Guid TemplateId,
    string SectionName,
    int DisplayOrder,
    List<QcChecklistItemDto> Items);

public record QcChecklistItemDto(
    Guid Id,
    Guid ChecklistId,
    string CheckpointName,
    string? Description,
    bool IsMandatory,
    bool EvidenceRequired,
    string ResultType,
    int Order);

public record QcSamplingRuleDto(
    Guid Id,
    Guid TemplateId,
    string Strategy,
    decimal ParameterValue,
    int MinSampleSize,
    int? MaxSampleSize,
    string? Notes);

public record CreateInspectionFromGrnRequest(
    Guid GrnId,
    Guid ItemId,
    Guid? BatchId = null,
    Guid? InspectorUserId = null,
    string? Notes = null);

public record RecordInspectionResultsRequest(
    Guid InspectionId,
    List<RecordChecklistLineResult> ChecklistResults,
    decimal AcceptedQuantity,
    decimal RejectedQuantity,
    decimal QuarantinedQuantity,
    string Outcome,
    bool RequiresApproval = false,
    string? Notes = null,
    List<RecordSupplierReturnLine>? SupplierReturnLines = null,
    Guid? SupplierId = null);

public record RecordSupplierReturnLine(decimal Quantity, string? Reason = null);

public record RecordChecklistLineResult(
    string ChecklistItemId,
    bool Passed,
    string? Notes = null,
    string? PhotoUrl = null);

public record QcInspectionDto(
    Guid Id,
    string InspectionNumber,
    Guid GrnId,
    string? GrnNumber,
    Guid TemplateId,
    string? TemplateName,
    Guid ItemId,
    string? ItemSku,
    string? ItemName,
    Guid? BatchId,
    string? BatchNumber,
    decimal TotalReceivedQuantity,
    int SampleSize,
    decimal AcceptedQuantity,
    decimal RejectedQuantity,
    decimal QuarantinedQuantity,
    string Outcome,
    Guid? InspectorUserId,
    DateTime? CompletedAt,
    bool RequiresApprovalForRelease,
    string? ApprovedByUserId,
    DateTime? ApprovedAt,
    string? Notes,
    List<QcInspectionLineDto> Lines,
    Guid? SupplierId = null,
    string? SupplierName = null);

public record QcInspectionLineDto(
    Guid Id,
    Guid InspectionId,
    Guid ChecklistItemId,
    string? CheckpointName,
    bool Passed,
    string? Notes,
    string? PhotoUrl);

public record CreateNcrRequest(
    string Title,
    string Severity,
    Guid? InspectionId,
    Guid? GrnId,
    Guid? ItemId,
    Guid? SupplierId,
    string RootCauseAnalysis,
    string? Notes = null);

public record AddNcrActionRequest(
    Guid NcrId,
    string ActionDescription,
    string AssignedTo,
    DateTime DueDate,
    string ActionType = "Corrective");

public record CloseNcrRequest(
    Guid NcrId,
    string ClosureEvidence);

public record NonConformanceReportDto(
    Guid Id,
    string NcrNumber,
    string Title,
    string Severity,
    Guid? InspectionId,
    Guid? GrnId,
    Guid? ItemId,
    string? ItemSku,
    Guid? SupplierId,
    string? SupplierName,
    string RootCauseAnalysis,
    string Status,
    DateTime IssuedAt,
    DateTime? ClosedAt,
    string? ClosureEvidence,
    string? Notes,
    List<CorrectiveActionDto> CorrectiveActions);

public record CorrectiveActionDto(
    Guid Id,
    Guid NcrId,
    string ActionDescription,
    string AssignedTo,
    DateTime DueDate,
    string ActionType,
    string Status,
    DateTime? CompletedAt,
    string? VerificationNotes);

public record CreateAuthenticityReviewRequest(
    Guid ItemId,
    Guid? BatchId = null,
    Guid? SupplierId = null,
    string? Notes = null);

public record AddAuthenticityDocRequest(
    Guid ReviewId,
    string DocumentType,
    string DocumentReference,
    string DocumentUrl);

public record AddAuthenticityEvidenceRequest(
    Guid ReviewId,
    string EvidenceType,
    string Description,
    string? PhotoUrl = null);

public record UpdateAuthenticityStatusRequest(
    Guid ReviewId,
    string NewStatus, // VerifiedDocuments, Suspicious, Rejected, UnderInvestigation
    string DecisionReason);

public record AuthenticityReviewDto(
    Guid Id,
    string ReviewNumber,
    Guid ItemId,
    string? ItemSku,
    string? ItemName,
    Guid? BatchId,
    string? BatchNumber,
    Guid? SupplierId,
    string? SupplierName,
    string WorkflowStatus,
    string? ReviewedByUserId,
    DateTime? ReviewedAt,
    bool AutoQuarantined,
    string? DecisionReason,
    string? Notes,
    List<AuthenticityDocumentDto> Documents,
    List<AuthenticityEvidenceDto> Evidences,
    List<AuthenticityInvestigationActionDto> Actions);

public record AuthenticityDocumentDto(
    Guid Id,
    Guid ReviewId,
    string DocumentType,
    string DocumentReference,
    string DocumentUrl,
    bool Verified);

public record AuthenticityEvidenceDto(
    Guid Id,
    Guid ReviewId,
    string EvidenceType,
    string Description,
    string? PhotoUrl);

public record AuthenticityInvestigationActionDto(
    Guid Id,
    Guid ReviewId,
    string ActionDescription,
    string TakenByUserId,
    string? Findings,
    DateTime Timestamp);

public record AuthenticityCheckRequest(Guid ItemId, string? BatchNumber = null, string? SerialNumber = null, Guid? SupplierId = null);
public record AuthenticityCheckDto(Guid ItemId, bool? BatchMatches, bool? SerialValid, bool? SupplierAuthorized, List<string> Findings, string Note);
