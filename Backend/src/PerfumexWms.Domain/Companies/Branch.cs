using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Companies;

/// <summary>A company-owned operating branch.</summary>
public sealed class Branch : BaseEntity, ICompanyScoped
{
    private Branch() { }

    public Branch(
        Guid companyId,
        string code,
        string name,
        string? address = null,
        string? contactName = null,
        string? contactEmail = null,
        string? contactPhone = null,
        bool isActive = true,
        Guid? managerUserId = null)
    {
        CompanyId = companyId;
        Code = code;
        Name = name;
        Address = address;
        ContactName = contactName;
        ContactEmail = contactEmail;
        ContactPhone = contactPhone;
        IsActive = isActive;
        ManagerUserId = managerUserId;
    }

    public Guid CompanyId { get; set; }
    public Company Company { get; private set; } = null!;
    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? Address { get; private set; }
    public Guid? ManagerUserId { get; private set; }
    public string? ContactName { get; private set; }
    public string? ContactEmail { get; private set; }
    public string? ContactPhone { get; private set; }
    public bool IsActive { get; private set; } = true;
    public ICollection<PerfumexWms.Domain.Warehouses.Warehouse> Warehouses { get; private set; } = new List<PerfumexWms.Domain.Warehouses.Warehouse>();
    public ICollection<PerfumexWms.Domain.Identity.UserBranch> UserMemberships { get; private set; } = new List<PerfumexWms.Domain.Identity.UserBranch>();

    public void UpdateDetails(string code, string name, string? address, Guid? managerUserId, string? contactName, string? contactEmail, string? contactPhone, bool isActive)
    {
        if (string.IsNullOrWhiteSpace(code) || code.Length > 50) throw new ArgumentException("Code is required and must not exceed 50 characters.", nameof(code));
        if (string.IsNullOrWhiteSpace(name) || name.Length > 200) throw new ArgumentException("Name is required and must not exceed 200 characters.", nameof(name));
        Code = code.Trim();
        Name = name.Trim();
        Address = address;
        ManagerUserId = managerUserId;
        ContactName = contactName;
        ContactEmail = contactEmail;
        ContactPhone = contactPhone;
        IsActive = isActive;
    }

    public void SetActive(bool isActive) => IsActive = isActive;
}
