using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Warehouses;
namespace PerfumexWms.Domain.Identity;

public sealed class UserWarehouse : BaseEntity, ICompanyScoped, IWarehouseScoped
{
    private UserWarehouse()
    {
    }
    public UserWarehouse(Guid userId, Guid companyId, Guid warehouseId)
    {
        if (userId == Guid.Empty)
            throw new ArgumentException("User is required.", nameof(userId));
        if (companyId == Guid.Empty)
            throw new ArgumentException("Company is required.", nameof(companyId));
        if (warehouseId == Guid.Empty)
            throw new ArgumentException("Warehouse is required.", nameof(warehouseId));
        UserId = userId;
        CompanyId = companyId;
        WarehouseId = warehouseId;
    }
    public Guid UserId
    {
        get; private set;
    }
    public User User { get; private set; } = null!;
    public Guid CompanyId
    {
        get; private set;
    }
    public Guid WarehouseId
    {
        get; private set;
    }
    public Warehouse Warehouse { get; private set; } = null!;
}
