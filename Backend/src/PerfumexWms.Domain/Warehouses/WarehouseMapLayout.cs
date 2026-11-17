using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Warehouses;
public sealed class WarehouseMapLayout : BaseEntity
{
 private WarehouseMapLayout() { }
 public WarehouseMapLayout(Guid warehouseId, string name, string layoutJson, bool isDefault = false)
 { WarehouseId=warehouseId; Name=name.Trim(); LayoutJson=layoutJson; IsDefault=isDefault; }
 public Guid WarehouseId {get;private set;} public Warehouse Warehouse {get;private set;}=null!; public string Name {get;private set;}=string.Empty; public string LayoutJson {get;private set;}=string.Empty; public bool IsDefault {get;private set;}
}
