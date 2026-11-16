namespace PerfumexWms.Domain.Common;

/// <summary>Marks data that belongs to one warehouse and must be isolated per warehouse.</summary>
public interface IWarehouseScoped
{
    Guid WarehouseId { get; set; }
}
