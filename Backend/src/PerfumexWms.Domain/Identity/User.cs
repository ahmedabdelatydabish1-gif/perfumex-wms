using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Identity;

/// <summary>A person account that can be assigned one or more system roles.</summary>
public sealed class User : BaseEntity
{
    private User() { }

    public User(string userName, string email, string displayName, bool isActive = true)
    {
        UserName = userName;
        Email = email;
        DisplayName = displayName;
        IsActive = isActive;
    }

    public string UserName { get; private set; } = string.Empty;
    public string Email { get; private set; } = string.Empty;
    public string DisplayName { get; private set; } = string.Empty;
    public bool IsActive { get; private set; } = true;
    public ICollection<UserRole> Roles { get; private set; } = new List<UserRole>();
    public ICollection<UserCompany> Companies { get; private set; } = new List<UserCompany>();
    public ICollection<UserBranch> Branches { get; private set; } = new List<UserBranch>();
    public ICollection<UserWarehouse> Warehouses { get; private set; } = new List<UserWarehouse>();
    public UserDefaults? Defaults { get; private set; }
}
