namespace PerfumexWms.Application.Returns;

/// <summary>
/// Starts a recall (tasks20 T130, F29). Recall initiation is a person's decision (CLAUDE.md rule 5): only a user calls this.
/// <see cref="BatchId"/> names the batch; v1's form gave the item and the batch number, which still works.
/// </summary>
public record InitiateRecallRequest(
    Guid TargetItemId,
    string BatchNumber,
    string Reason,
    string SeverityLevel,
    Guid? BatchId = null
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

public sealed record RecallLotDto(string BatchNumber, string ItemSku, string WarehouseCode, string LocationCode, decimal Quantity, string? StatusBefore, bool Held);

public sealed record RecallCustomerDto(string CustomerCode, string CustomerName, string? ContactEmail, string? OrderNumber, string? OrderStatus, string? BatchNumber,
    decimal Quantity, string Channel, string NotificationStatus);

/// <summary>
/// GET /api/v1/recalls/{id}/report: the recall as one printable record (tasks20 T130). The batches come from the genealogy
/// (the batch and the finished batches made from it); the stock and the customers are what the system recorded.
/// </summary>
public sealed record RecallReportDto(
    Guid RecallId,
    string RecallCode,
    string Status,
    string Reason,
    string SeverityLevel,
    string TargetBatchNumber,
    string? TargetItemSku,
    IReadOnlyList<string> Batches,
    DateTime InitiatedAt,
    string? InitiatedBy,
    DateTime? QuarantinedAt,
    string? QuarantinedBy,
    DateTime? NotifiedAt,
    string? NotifiedBy,
    DateTime? ClosedAt,
    string? ClosedBy,
    string? CloseNotes,
    decimal TotalAffected,
    decimal TotalHeld,
    IReadOnlyList<RecallLotDto> Lots,
    IReadOnlyList<RecallCustomerDto> Customers);

public sealed record RecallListItemDto(Guid RecallId, string RecallCode, string TargetBatchNumber, string Status, string SeverityLevel, DateTime InitiatedAt, decimal TotalAffected);

public sealed record CloseRecallRequest(string Notes);
