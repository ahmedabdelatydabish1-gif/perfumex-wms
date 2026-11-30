namespace PerfumexWms.Application.Safety;

/// <summary>Safety and compliance records (tasks20 T158).</summary>
public interface IComplianceRecordService
{
    Task<IReadOnlyList<ComplianceRecordDto>> ListAsync(Guid? warehouseId, string? recordType, bool overdueOnly, CancellationToken ct = default);
    Task<ComplianceRecordDto> CreateAsync(CreateComplianceRecordRequest request, CancellationToken ct = default);
}

public sealed record CreateComplianceRecordRequest(
    Guid WarehouseId, string RecordType, string Title, DateTime PerformedAt, string Result, DateTime? NextDueAt, Guid? DocumentId, string? Notes);

public sealed record ComplianceRecordDto(
    Guid Id, Guid WarehouseId, string RecordType, string Title, DateTime PerformedAt, string Result, string RecordedByUserId,
    DateTime? NextDueAt, bool Overdue, Guid? DocumentId, string? Notes);
