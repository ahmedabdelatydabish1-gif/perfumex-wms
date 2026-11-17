using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Tasks;

public class WarehouseException : BaseEntity
{
    public string ExceptionNumber { get; private set; } = string.Empty;
    public Guid WarehouseId { get; private set; }
    public string ExceptionType { get; private set; } = string.Empty; // LocationFull, IncompatibleStorage, QuantityMismatch, RestrictedLocation, DamagedFound, TransferLost
    public string Severity { get; private set; } = "Medium"; // Low, Medium, High, Critical
    public Guid? RelatedTaskId { get; private set; }
    public Guid? RelatedTransferId { get; private set; }
    public Guid? LocationId { get; private set; }
    public Guid? ItemId { get; private set; }
    public Guid? BatchId { get; private set; }
    public string Description { get; private set; } = string.Empty;

    public Guid? ReportedByUserId { get; private set; }
    public Guid? AssignedToUserId { get; private set; }
    public string Status { get; private set; } = "Open"; // Open, Investigating, Resolved, Closed
    public string? ResolutionAction { get; private set; }
    public string? ResolutionNotes { get; private set; }
    public DateTime? ResolvedAt { get; private set; }

    private WarehouseException() { }

    public WarehouseException(
        string exceptionNumber,
        Guid warehouseId,
        string exceptionType,
        string severity,
        string description,
        Guid? relatedTaskId = null,
        Guid? locationId = null,
        Guid? itemId = null,
        Guid? reportedByUserId = null)
    {
        ExceptionNumber = exceptionNumber;
        WarehouseId = warehouseId;
        ExceptionType = exceptionType;
        Severity = severity;
        Description = description;
        RelatedTaskId = relatedTaskId;
        LocationId = locationId;
        ItemId = itemId;
        ReportedByUserId = reportedByUserId;
        Status = "Open";
    }

    public void AssignTo(Guid userId)
    {
        AssignedToUserId = userId;
        Status = "Investigating";
    }

    public void Resolve(string resolutionAction, string notes)
    {
        ResolutionAction = resolutionAction;
        ResolutionNotes = notes;
        ResolvedAt = DateTime.UtcNow;
        Status = "Resolved";
    }

    public void Close()
    {
        Status = "Closed";
    }
}
