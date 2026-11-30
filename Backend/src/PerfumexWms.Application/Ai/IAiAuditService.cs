namespace PerfumexWms.Application.Ai;

/// <summary>The AI audit list (tasks20 T152, F71): every AI card and AI-extracted draft with who prepared and who confirmed it.</summary>
public interface IAiAuditService
{
    Task<IReadOnlyList<AiAuditRecordDto>> ListAsync(DateTime fromUtc, DateTime toUtc, CancellationToken ct = default);
}

/// <summary>ConfirmedBy is null while no person has decided; Outcome is the decision (or the draft status).</summary>
public sealed record AiAuditRecordDto(
    string RecordType, Guid RecordId, string Reference, string PreparedBy, string? ConfirmedBy, string? Outcome, DateTime CreatedAt, DateTime? ConfirmedAt);
