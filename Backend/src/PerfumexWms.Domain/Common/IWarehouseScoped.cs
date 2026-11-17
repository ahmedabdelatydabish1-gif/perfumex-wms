namespace PerfumexWms.Domain.Common;

/// <summary>Marks data isolated to a company and warehouse pair.</summary>
public interface IWarehouseScoped { Guid CompanyId { get; } Guid WarehouseId { get; } }
