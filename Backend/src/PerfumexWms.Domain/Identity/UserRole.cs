using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Identity;

/// <summary>Joins a user to an assigned role.</summary>
public sealed class UserRole : BaseEntity
{
    private UserRole() { }

    public UserRole(Guid userId, Guid roleId)
    {
        UserId = userId;
        RoleId = roleId;
    }

    public Guid UserId { get; private set; }
    public User User { get; private set; } = null!;
    public Guid RoleId { get; private set; }
    public Role Role { get; private set; } = null!;
}
