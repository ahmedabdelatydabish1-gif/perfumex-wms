using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.Companies;
using PerfumexWms.Domain.Identity;

namespace PerfumexWms.Domain.Warehouses;

/// <summary>A physical or operational warehouse owned by a company and branch.</summary>
public sealed class Warehouse : BaseEntity, ICompanyScoped, IBranchScoped
{
    private Warehouse() { }

    public Warehouse(Guid companyId, Guid branchId, string code, string name, string type,
        string? address = null, Guid? managerUserId = null, decimal? capacity = null, bool isActive = true)
    {
        if (companyId == Guid.Empty) throw new ArgumentException("Company is required.", nameof(companyId));
        if (branchId == Guid.Empty) throw new ArgumentException("Branch is required.", nameof(branchId));
        if (string.IsNullOrWhiteSpace(code) || code.Length > 50) throw new ArgumentException("Code is required and must not exceed 50 characters.", nameof(code));
        if (string.IsNullOrWhiteSpace(name) || name.Length > 200) throw new ArgumentException("Name is required and must not exceed 200 characters.", nameof(name));
        if (string.IsNullOrWhiteSpace(type) || type.Length > 50) throw new ArgumentException("Type is required and must not exceed 50 characters.", nameof(type));
        if (capacity < 0) throw new ArgumentOutOfRangeException(nameof(capacity), "Capacity cannot be negative.");
        CompanyId = companyId; BranchId = branchId; Code = code.Trim(); Name = name.Trim(); Type = type.Trim();
        Address = address; ManagerUserId = managerUserId; Capacity = capacity; IsActive = isActive;
    }

    public Guid CompanyId { get; private set; }
    public Company Company { get; private set; } = null!;
    public Guid BranchId { get; private set; }
    public Branch Branch { get; private set; } = null!;
    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string Type { get; private set; } = string.Empty;
    public string? Address { get; private set; }
    public Guid? ManagerUserId { get; private set; }
    public User? Manager { get; private set; }
    public decimal? Capacity { get; private set; }
    public bool IsActive { get; private set; } = true;
    public ICollection<UserWarehouse> UserAssignments { get; private set; } = new List<UserWarehouse>();
    public ICollection<Location> Locations { get; private set; } = new List<Location>();

    public void SetActive(bool isActive) => IsActive = isActive;

    public void UpdateDetails(string code, string name, string type, string? address, Guid? managerUserId, decimal? capacity, bool isActive)
    {
        if (string.IsNullOrWhiteSpace(code) || code.Length > 50) throw new ArgumentException("Code is required and must not exceed 50 characters.", nameof(code));
        if (string.IsNullOrWhiteSpace(name) || name.Length > 200) throw new ArgumentException("Name is required and must not exceed 200 characters.", nameof(name));
        if (string.IsNullOrWhiteSpace(type) || type.Length > 50) throw new ArgumentException("Type is required and must not exceed 50 characters.", nameof(type));
        if (capacity < 0) throw new ArgumentOutOfRangeException(nameof(capacity), "Capacity cannot be negative.");
        Code = code.Trim(); Name = name.Trim(); Type = type.Trim(); Address = address;
        ManagerUserId = managerUserId; Capacity = capacity; IsActive = isActive;
    }
}
