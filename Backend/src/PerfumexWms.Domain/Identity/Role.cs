using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Identity;

/// <summary>A named set of permissions assignable to users.</summary>
public sealed class Role : BaseEntity
{
    private Role() { }

    public Role(string code, string name, string? description = null, bool isSystemRole = false, bool isActive = true)
    {
        Code = code;
        Name = name;
        Description = description;
        IsSystemRole = isSystemRole;
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public bool IsSystemRole { get; private set; }
    public bool IsSeeded { get; private set; }
    public bool IsActive { get; private set; } = true;
    public void MarkAsSeeded() => IsSeeded = true;
    public void Update(string name, string? description, bool isActive)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Trim().Length > 200) throw new ArgumentException("Role name is required and must be at most 200 characters.", nameof(name));
        if (description?.Length > 500) throw new ArgumentException("Description cannot exceed 500 characters.", nameof(description));
        Name = name.Trim(); Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim(); IsActive = isActive;
    }
    public void SetActive(bool isActive) => IsActive = isActive;

    public ICollection<UserRole> Users { get; private set; } = new List<UserRole>();
    public ICollection<RolePermission> Permissions { get; private set; } = new List<RolePermission>();
}
