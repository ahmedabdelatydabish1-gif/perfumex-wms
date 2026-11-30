namespace PerfumexWms.Application.Reports;

public interface IReportScheduleService
{
    Task<IReadOnlyList<ReportScheduleDto>> ListAsync(CancellationToken ct = default);
    Task<ReportScheduleDto> CreateAsync(CreateReportScheduleRequest request, CancellationToken ct = default);
    Task DeactivateAsync(Guid id, CancellationToken ct = default);
    /// <summary>Sends every due schedule; returns how many notifications went out.</summary>
    Task<int> SendDueAsync(DateTime nowUtc, CancellationToken ct = default);
}

public sealed record CreateReportScheduleRequest(string ReportCode, string Frequency, int HourUtc, List<Guid> RecipientUserIds);
public sealed record ReportScheduleDto(Guid Id, string ReportCode, string Frequency, int HourUtc, List<Guid> RecipientUserIds, bool IsActive, DateTime? LastSentAt);
