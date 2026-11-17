using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Identity;

/// <summary>A permission catalog entry that can be granted to a role.</summary>
public sealed class Permission : BaseEntity
{
    private Permission() { }

    public Permission(string code, string name, string? description = null, bool isActive = true)
    {
        Code = code;
        Name = name;
        Description = description;
        IsActive = isActive;
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public bool IsActive { get; private set; } = true;
    public ICollection<RolePermission> Roles { get; private set; } = new List<RolePermission>();
}
