namespace PerfumexWms.Application.Labor;

public record LogTaskTimeRequest(
    Guid TaskId,
    Guid UserId,
    string Action // Start, Pause, Resume, Complete, Cancel
);

public record RecordLaborEventRequest(
    Guid UserId,
    string EventType, // Error, Exception, Rework
    string Details
);

public record WorkloadReassignmentRequest(
    Guid WarehouseId,
    Guid? ZoneId,
    Guid FromUserId,
    Guid ToUserId,
    string Reason
);

public record LaborKpiSummaryDto(
    Guid UserId,
    int TasksAssigned,
    int TasksCompleted,
    int TasksOverdue,
    double AvgPickingTimeSeconds,
    decimal ReceivingLinesPerHour,
    decimal AccuracyRate,
    decimal CompletionRate,
    decimal ReworkRate
);
