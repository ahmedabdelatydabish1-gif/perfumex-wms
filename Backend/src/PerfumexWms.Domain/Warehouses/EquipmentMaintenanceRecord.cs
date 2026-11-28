using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Warehouses;

public sealed class EquipmentMaintenanceRecord : BaseEntity
{
    private EquipmentMaintenanceRecord()
    {
    }
    public EquipmentMaintenanceRecord(Guid equipmentId, string recordType, string description, DateTime performedAt, DateTime? nextMaintenanceAt = null)
    {
        EquipmentId = equipmentId;
        RecordType = recordType.Trim();
        Description = description.Trim();
        PerformedAt = performedAt;
        NextMaintenanceAt = nextMaintenanceAt;
    }
    public Guid EquipmentId
    {
        get; private set;
    }
    public WarehouseEquipment Equipment { get; private set; } = null!; public string RecordType { get; private set; } = string.Empty; public string Description { get; private set; } = string.Empty; public DateTime PerformedAt
    {
        get; private set;
    }
    public DateTime? NextMaintenanceAt
    {
        get; private set;
    }
}
