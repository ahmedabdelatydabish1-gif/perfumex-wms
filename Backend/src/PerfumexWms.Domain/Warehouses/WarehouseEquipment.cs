using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Warehouses;

public sealed class WarehouseEquipment : BaseEntity
{
    private WarehouseEquipment()
    {
    }
    public WarehouseEquipment(Guid warehouseId, string code, string name, string type, DateTime? nextMaintenanceAt = null)
    {
        WarehouseId = warehouseId;
        Code = code.Trim();
        Name = name.Trim();
        Type = type.Trim();
        NextMaintenanceAt = nextMaintenanceAt;
        Status = "Operational";
    }
    public Guid WarehouseId
    {
        get; private set;
    }
    public Warehouse Warehouse { get; private set; } = null!; public string Code { get; private set; } = string.Empty; public string Name { get; private set; } = string.Empty; public string Type { get; private set; } = string.Empty; public string Status { get; private set; } = string.Empty; public DateTime? NextMaintenanceAt
    {
        get; private set;
    }
    public ICollection<EquipmentMaintenanceRecord> MaintenanceRecords { get; private set; } = new List<EquipmentMaintenanceRecord>();
    public void LogFault(string description)
    {
        Status = "Fault";
        MaintenanceRecords.Add(new EquipmentMaintenanceRecord(Id, "Fault", description, DateTime.UtcNow));
    }
    public void SetNextMaintenance(DateTime? date) => NextMaintenanceAt = date;
}
