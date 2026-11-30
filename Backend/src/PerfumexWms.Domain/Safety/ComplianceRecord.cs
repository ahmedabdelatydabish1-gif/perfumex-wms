using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Safety;

/// <summary>
/// A safety and compliance record (tasks20 T158, F77): an inspection, a training session, an equipment maintenance or a civil defense
/// report, with when it was done, by whom (from the token), the result, the evidence document and when the next one is due.
/// </summary>
public sealed class ComplianceRecord : BaseEntity
{
    public static readonly string[] Types = ["Inspection", "Training", "Maintenance", "CivilDefenseReport"];
    public static readonly string[] Results = ["Pass", "Fail", "ActionRequired", "Completed"];

    private ComplianceRecord() { }

    public ComplianceRecord(Guid warehouseId, string recordType, string title, DateTime performedAt, string result, string recordedByUserId,
        DateTime? nextDueAt, Guid? documentId, string? notes)
    {
        if (!Types.Contains(recordType)) throw new ArgumentException("Unknown record type.", nameof(recordType));
        if (!Results.Contains(result)) throw new ArgumentException("Unknown result.", nameof(result));
        if (string.IsNullOrWhiteSpace(title)) throw new ArgumentException("A title is required.", nameof(title));
        if (nextDueAt != null && nextDueAt <= performedAt) throw new ArgumentException("The next due date is after the performed date.", nameof(nextDueAt));
        WarehouseId = warehouseId;
        RecordType = recordType;
        Title = title.Trim();
        PerformedAt = performedAt;
        Result = result;
        RecordedByUserId = recordedByUserId;
        NextDueAt = nextDueAt;
        DocumentId = documentId;
        Notes = notes;
    }

    public Guid WarehouseId { get; private set; }
    public string RecordType { get; private set; } = string.Empty;
    public string Title { get; private set; } = string.Empty;
    public DateTime PerformedAt { get; private set; }
    public string Result { get; private set; } = string.Empty;
    public string RecordedByUserId { get; private set; } = string.Empty;
    public DateTime? NextDueAt { get; private set; }
    public Guid? DocumentId { get; private set; }
    public string? Notes { get; private set; }

    public bool IsOverdue(DateTime nowUtc) => NextDueAt != null && NextDueAt < nowUtc;
}
