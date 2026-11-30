using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Inbound;

public sealed class InboundAppointment : BaseEntity
{
    private InboundAppointment() { }

    public InboundAppointment(
        string appointmentNumber,
        Guid? asnId,
        Guid warehouseId,
        Guid dockLocationId,
        DateTime scheduledStartTime,
        DateTime scheduledEndTime,
        string? vehicleInfo = null,
        string? driverName = null,
        string? driverContact = null,
        int expectedPallets = 0,
        int expectedCartons = 0,
        string? assignedTeam = null,
        string? notes = null)
    {
        AppointmentNumber = appointmentNumber;
        AsnId = asnId;
        WarehouseId = warehouseId;
        DockLocationId = dockLocationId;
        ScheduledStartTime = scheduledStartTime;
        ScheduledEndTime = scheduledEndTime;
        VehicleInfo = vehicleInfo;
        DriverName = driverName;
        DriverContact = driverContact;
        ExpectedPallets = expectedPallets;
        ExpectedCartons = expectedCartons;
        AssignedTeam = assignedTeam;
        Notes = notes;
        Status = "Scheduled"; // Scheduled, Arrived, InProgress, Completed, Cancelled, NoShow
    }

    public string AppointmentNumber { get; private set; } = null!;
    public Guid? AsnId { get; private set; }
    public Guid WarehouseId { get; private set; }
    public Guid DockLocationId { get; private set; }
    public DateTime ScheduledStartTime { get; private set; }
    public DateTime ScheduledEndTime { get; private set; }
    public string? VehicleInfo { get; private set; }
    public string? DriverName { get; private set; }
    public string? DriverContact { get; private set; }
    public int ExpectedPallets { get; private set; }
    public int ExpectedCartons { get; private set; }
    public string? AssignedTeam { get; private set; }
    public string Status { get; private set; } = "Scheduled";
    public DateTime? ActualArrivalTime { get; private set; }
    public DateTime? ActualDepartureTime { get; private set; }
    public string? Notes { get; private set; }

    /// <summary>The workers assigned to unload (tasks20 T140): user ids, comma separated. v1 had only a free-text team name.</summary>
    public string AssignedUserIds { get; private set; } = string.Empty;

    public IReadOnlyList<Guid> Workers => AssignedUserIds.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(Guid.Parse).ToList();

    public void AssignWorkers(IEnumerable<Guid> userIds) => AssignedUserIds = string.Join(',', userIds.Distinct());

    public bool Overlaps(DateTime start, DateTime end) => ScheduledStartTime < end && start < ScheduledEndTime;

    public void MarkArrived()
    {
        Status = "Arrived";
        ActualArrivalTime = DateTime.UtcNow;
    }

    public void MarkCompleted()
    {
        Status = "Completed";
        ActualDepartureTime = DateTime.UtcNow;
    }
}
