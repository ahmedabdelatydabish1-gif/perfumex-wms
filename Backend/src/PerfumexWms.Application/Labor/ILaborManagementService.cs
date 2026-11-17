using PerfumexWms.Domain.Labor;

namespace PerfumexWms.Application.Labor;

public interface ILaborManagementService
{
    Task<TaskTimeLog> LogTaskTimeAsync(LogTaskTimeRequest req, CancellationToken ct = default);
    Task<LaborActivityEvent> RecordActivityEventAsync(RecordLaborEventRequest req, CancellationToken ct = default);
    Task<WorkloadDistributionRecord> ReassignWorkloadAsync(WorkloadReassignmentRequest req, CancellationToken ct = default);
    Task<LaborKpiSummaryDto> CalculateEmployeeKpisAsync(Guid userId, DateTime start, DateTime end, CancellationToken ct = default);
    Task<List<EmployeePerformanceMetric>> ComparePerformanceAsync(string taskType, DateTime start, DateTime end, CancellationToken ct = default);
}
