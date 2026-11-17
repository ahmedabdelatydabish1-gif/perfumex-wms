using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Inbound;

public sealed class ReceivingSession : BaseEntity
{
    private ReceivingSession() { }

    public ReceivingSession(
        string sessionNumber,
        Guid warehouseId,
        Guid? asnId = null,
        Guid? appointmentId = null,
        Guid? receivingLocationId = null,
        Guid? assignedUserId = null,
        bool isUnplanned = false,
        string? notes = null)
    {
        SessionNumber = sessionNumber;
        WarehouseId = warehouseId;
        AsnId = asnId;
        AppointmentId = appointmentId;
        ReceivingLocationId = receivingLocationId;
        AssignedUserId = assignedUserId;
        IsUnplanned = isUnplanned;
        Notes = notes;
        Status = "Active"; // Active, Paused, Completed, Cancelled
        StartedAt = DateTime.UtcNow;
    }

    public string SessionNumber { get; private set; } = null!;
    public Guid WarehouseId { get; private set; }
    public Guid? AsnId { get; private set; }
    public Guid? AppointmentId { get; private set; }
    public Guid? ReceivingLocationId { get; private set; }
    public Guid? AssignedUserId { get; private set; }
    public bool IsUnplanned { get; private set; }
    public string Status { get; private set; } = "Active";
    public DateTime StartedAt { get; private set; }
    public DateTime? CompletedAt { get; private set; }
    public string? Notes { get; private set; }

    public void Complete()
    {
        Status = "Completed";
        CompletedAt = DateTime.UtcNow;
    }
}
