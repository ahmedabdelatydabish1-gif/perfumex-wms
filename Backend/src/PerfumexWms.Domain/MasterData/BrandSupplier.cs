using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Relationship linking a brand to an approved supplier or authorized distributor.
/// Grounded in authenticity and official distribution channel verification.
/// </summary>
public sealed class BrandSupplier : BaseEntity
{
    private BrandSupplier() { }

    public BrandSupplier(
        Guid brandId,
        Guid supplierId,
        string supplierName,
        string relationshipType,
        bool isAuthorized = true,
        string? contractNumber = null,
        DateTime? startDate = null,
        DateTime? endDate = null,
        string? notes = null,
        bool isActive = true)
    {
        BrandId = brandId;
        SupplierId = supplierId;
        SupplierName = string.IsNullOrWhiteSpace(supplierName) ? throw new ArgumentException("Supplier name required", nameof(supplierName)) : supplierName.Trim();
        RelationshipType = string.IsNullOrWhiteSpace(relationshipType) ? "AuthorizedDistributor" : relationshipType.Trim();
        IsAuthorized = isAuthorized;
        ContractNumber = string.IsNullOrWhiteSpace(contractNumber) ? null : contractNumber.Trim();
        StartDate = startDate;
        EndDate = endDate;
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        IsActive = isActive;
    }

    public Guid BrandId { get; private set; }
    public Brand? Brand { get; private set; }
    public Guid SupplierId { get; private set; }
    public string SupplierName { get; private set; } = string.Empty;
    public string RelationshipType { get; private set; } = "AuthorizedDistributor";
    public bool IsAuthorized { get; private set; } = true;
    public string? ContractNumber { get; private set; }
    public DateTime? StartDate { get; private set; }
    public DateTime? EndDate { get; private set; }
    public string? Notes { get; private set; }
    public bool IsActive { get; private set; } = true;

    public void Update(
        string relationshipType,
        bool isAuthorized,
        string? contractNumber,
        DateTime? startDate,
        DateTime? endDate,
        string? notes,
        bool isActive)
    {
        RelationshipType = string.IsNullOrWhiteSpace(relationshipType) ? "AuthorizedDistributor" : relationshipType.Trim();
        IsAuthorized = isAuthorized;
        ContractNumber = string.IsNullOrWhiteSpace(contractNumber) ? null : contractNumber.Trim();
        StartDate = startDate;
        EndDate = endDate;
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        IsActive = isActive;
    }
}
