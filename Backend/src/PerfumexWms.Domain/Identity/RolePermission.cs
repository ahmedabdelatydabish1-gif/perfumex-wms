using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Identity;

/// <summary>Joins a role to a permission without permitting duplicate grants.</summary>
public sealed class RolePermission : BaseEntity
{
    private RolePermission() { }

    public RolePermission(Guid roleId, Guid permissionId)
    {
        RoleId = roleId;
        PermissionId = permissionId;
    }

    public Guid RoleId { get; private set; }
    public Role Role { get; private set; } = null!;
    public Guid PermissionId { get; private set; }
    public Permission Permission { get; private set; } = null!;
}
