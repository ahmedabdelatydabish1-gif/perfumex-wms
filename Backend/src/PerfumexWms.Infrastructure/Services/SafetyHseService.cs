using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Safety;
using PerfumexWms.Domain.Safety;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class SafetyHseService : ISafetyHseService
{
    private readonly AppDbContext _db;

    public SafetyHseService(AppDbContext db) => _db = db;

    public async Task<HseRule> CreateHseRuleAsync(CreateHseRuleRequest req, CancellationToken ct = default)
    {
        var rule = new HseRule
        {
            RuleCode = req.RuleCode,
            Title = req.Title,
            Description = req.Description,
            HazardClassification = req.HazardClassification,
            MaxAllowedQuantityLiters = req.MaxAllowedQuantityLiters,
            RequiredPpe = req.RequiredPpe,
            IsActive = true
        };
        _db.Set<HseRule>().Add(rule);
        await _db.SaveChangesAsync(ct);
        return rule;
    }

    public async Task<SafetyIncident> ReportIncidentAsync(ReportSafetyIncidentRequest req, CancellationToken ct = default)
    {
        var inc = new SafetyIncident
        {
            IncidentNumber = $"HSE-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString()[..6].ToUpper()}",
            IncidentDate = DateTime.UtcNow,
            LocationId = req.LocationId,
            IncidentType = req.IncidentType,
            Severity = req.Severity,
            Description = req.Description,
            CorrectiveAction = req.CorrectiveAction,
            Status = "Reported"
        };
        _db.Set<SafetyIncident>().Add(inc);
        await _db.SaveChangesAsync(ct);
        return inc;
    }

    public async Task<bool> VerifySafetyComplianceAsync(Guid locationId, string hazardClass, decimal additionalVolumeLiters, CancellationToken ct = default)
    {
        var rule = await _db.Set<HseRule>()
            .FirstOrDefaultAsync(r => r.HazardClassification == hazardClass && r.IsActive, ct);

        if (rule != null && additionalVolumeLiters > rule.MaxAllowedQuantityLiters)
            return false;

        return true;
    }

    public async Task<List<SafetyIncident>> GetIncidentsAsync(CancellationToken ct = default) =>
        await _db.Set<SafetyIncident>().OrderByDescending(i => i.IncidentDate).ToListAsync(ct);
}
