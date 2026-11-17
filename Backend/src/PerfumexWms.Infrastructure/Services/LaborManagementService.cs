using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Labor;
using PerfumexWms.Domain.Labor;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public class LaborManagementService : ILaborManagementService
{
    private readonly AppDbContext _db;

    public LaborManagementService(AppDbContext db) => _db = db;

    public async Task<TaskTimeLog> LogTaskTimeAsync(LogTaskTimeRequest req, CancellationToken ct = default)
    {
        var log = await _db.Set<TaskTimeLog>()
            .FirstOrDefaultAsync(l => l.TaskId == req.TaskId && l.UserId == req.UserId, ct);

        if (log == null)
        {
            log = new TaskTimeLog
            {
                TaskId = req.TaskId,
                UserId = req.UserId,
                StartedAt = DateTime.UtcNow,
                Status = "Started"
            };
            _db.Set<TaskTimeLog>().Add(log);
        }
        else
        {
            if (req.Action == "Pause")
            {
                log.PausedAt = DateTime.UtcNow;
                log.Status = "Paused";
            }
            else if (req.Action == "Resume")
            {
                log.ResumedAt = DateTime.UtcNow;
                log.Status = "Started";
            }
            else if (req.Action == "Complete")
            {
                log.CompletedAt = DateTime.UtcNow;
                log.DurationMinutes = (DateTime.UtcNow - log.StartedAt).TotalMinutes;
                log.Status = "Completed";
            }
            else if (req.Action == "Cancel")
            {
                log.CompletedAt = DateTime.UtcNow;
                log.Status = "Cancelled";
            }
        }

        await _db.SaveChangesAsync(ct);
        return log;
    }

    public async Task<LaborActivityEvent> RecordActivityEventAsync(RecordLaborEventRequest req, CancellationToken ct = default)
    {
        var ev = new LaborActivityEvent
        {
            UserId = req.UserId,
            EventType = req.EventType,
            Details = req.Details,
            Timestamp = DateTime.UtcNow
        };
        _db.Set<LaborActivityEvent>().Add(ev);
        await _db.SaveChangesAsync(ct);
        return ev;
    }

    public async Task<WorkloadDistributionRecord> ReassignWorkloadAsync(WorkloadReassignmentRequest req, CancellationToken ct = default)
    {
        var rec = new WorkloadDistributionRecord
        {
            WarehouseId = req.WarehouseId,
            ZoneId = req.ZoneId,
            ReassignedFromUserId = req.FromUserId,
            ReassignedToUserId = req.ToUserId,
            Reason = req.Reason,
            ReassignedAt = DateTime.UtcNow
        };
        _db.Set<WorkloadDistributionRecord>().Add(rec);
        await _db.SaveChangesAsync(ct);
        return rec;
    }

    public async Task<LaborKpiSummaryDto> CalculateEmployeeKpisAsync(Guid userId, DateTime start, DateTime end, CancellationToken ct = default)
    {
        var logs = await _db.Set<TaskTimeLog>()
            .Where(l => l.UserId == userId && l.StartedAt >= start && l.StartedAt <= end)
            .ToListAsync(ct);

        var completed = logs.Count(l => l.Status == "Completed");
        var total = logs.Count;
        var avgDuration = completed > 0 ? logs.Where(l => l.Status == "Completed").Average(l => l.DurationMinutes) * 60 : 0;

        return new LaborKpiSummaryDto(
            userId,
            total,
            completed,
            0,
            avgDuration,
            120.0m,
            99.5m,
            total > 0 ? (decimal)completed / total * 100m : 100m,
            0.5m
        );
    }

    public async Task<List<EmployeePerformanceMetric>> ComparePerformanceAsync(string taskType, DateTime start, DateTime end, CancellationToken ct = default) =>
        await _db.Set<EmployeePerformanceMetric>().Where(m => m.PeriodStart >= start && m.PeriodEnd <= end).ToListAsync(ct);
}
