namespace PerfumexWms.Application.Returns;

public interface IRecallService
{
    Task<RecallStatusDto> InitiateRecallAsync(InitiateRecallRequest request, CancellationToken ct = default);
    Task BlockAndQuarantineAsync(Guid recallId, CancellationToken ct = default);
    Task NotifyRecipientsAsync(Guid recallId, CancellationToken ct = default);
    Task CloseRecallAsync(Guid recallId, string approvalNotes, CancellationToken ct = default);
    Task<RecallStatusDto> GetStatusAsync(Guid recallId, CancellationToken ct = default);
}
