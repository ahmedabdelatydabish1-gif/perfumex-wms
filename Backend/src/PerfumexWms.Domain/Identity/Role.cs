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

    public ICollection<UserRole> Users { get; private set; } = new List<UserRole>();
    public ICollection<RolePermission> Permissions { get; private set; } = new List<RolePermission>();
}
