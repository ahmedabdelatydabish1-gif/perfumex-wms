namespace PerfumexWms.Application.Returns;

/// <summary>
/// Batch recall (tasks20 T130, F29): a person starts it; the system finds the affected batches, stock and customers from the
/// genealogy, holds the stock in quarantine through the ledger, notifies, and keeps the report.
/// </summary>
public interface IRecallService
{
    Task<RecallStatusDto> InitiateRecallAsync(InitiateRecallRequest request, CancellationToken ct = default);
    Task BlockAndQuarantineAsync(Guid recallId, CancellationToken ct = default);
    Task NotifyRecipientsAsync(Guid recallId, CancellationToken ct = default);
    Task CloseRecallAsync(Guid recallId, string approvalNotes, CancellationToken ct = default);
    Task<RecallStatusDto> GetStatusAsync(Guid recallId, CancellationToken ct = default);
    Task<RecallReportDto> GetReportAsync(Guid recallId, CancellationToken ct = default);
    Task<IReadOnlyList<RecallListItemDto>> ListAsync(CancellationToken ct = default);
}
