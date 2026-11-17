using PerfumexWms.Domain.Safety;

namespace PerfumexWms.Application.Safety;

public interface ISafetyHseService
{
    Task<HseRule> CreateHseRuleAsync(CreateHseRuleRequest req, CancellationToken ct = default);
    Task<SafetyIncident> ReportIncidentAsync(ReportSafetyIncidentRequest req, CancellationToken ct = default);
    Task<bool> VerifySafetyComplianceAsync(Guid locationId, string hazardClass, decimal additionalVolumeLiters, CancellationToken ct = default);
    Task<List<SafetyIncident>> GetIncidentsAsync(CancellationToken ct = default);
}
