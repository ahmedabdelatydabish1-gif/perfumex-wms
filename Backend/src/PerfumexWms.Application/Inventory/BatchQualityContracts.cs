namespace PerfumexWms.Application.Inventory;

/// <summary>
/// POST /api/v1/batches/{id}/quality-decision (tasks20 T133, F12): a person releases or rejects a received batch. Quality release
/// is never automatic (CLAUDE.md rule 5): the decision carries the person (from the token) and a reason.
/// </summary>
public sealed record BatchQualityDecisionRequest(string Decision, string Reason);

public sealed record BatchQualityDecisionDto(Guid BatchId, string BatchNumber, string QcStatus, string DecidedBy, DateTime DecidedAt, string Reason, decimal QuantityMoved, string ToStatus);

public interface IBatchQualityService
{
    Task<BatchQualityDecisionDto> DecideAsync(Guid batchId, BatchQualityDecisionRequest request, CancellationToken ct = default);
}
