using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

public sealed class SupplierBrand : BaseEntity
{
    private SupplierBrand() { }

    public SupplierBrand(Guid supplierId, Guid brandId, string relationshipType = "AuthorizedDistributor", bool isActive = true)
    {
        SupplierId = supplierId;
        BrandId = brandId;
        RelationshipType = string.IsNullOrWhiteSpace(relationshipType) ? "AuthorizedDistributor" : relationshipType.Trim();
        IsActive = isActive;
    }

    public Guid SupplierId { get; private set; }
    public Supplier? Supplier { get; private set; }
    public Guid BrandId { get; private set; }
    public Brand? Brand { get; private set; }
    public string RelationshipType { get; private set; } = "AuthorizedDistributor";
    public bool IsActive { get; private set; } = true;
}
