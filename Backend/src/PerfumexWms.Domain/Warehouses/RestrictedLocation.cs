using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Warehouses;

public sealed class RestrictedLocation : BaseEntity
{
    private RestrictedLocation()
    {
    }
    public RestrictedLocation(Guid locationId, string securityLevel, string? allowedRoles = null, string? allowedUsers = null, bool approvalRequired = false)
    {
        LocationId = locationId;
        SecurityLevel = securityLevel.Trim();
        AllowedRoles = allowedRoles;
        AllowedUsers = allowedUsers;
        ApprovalRequired = approvalRequired;
        IsActive = true;
    }
    public Guid LocationId
    {
        get; private set;
    }
    public Location Location { get; private set; } = null!; public string SecurityLevel { get; private set; } = string.Empty; public string? AllowedRoles
    {
        get; private set;
    }
    public string? AllowedUsers
    {
        get; private set;
    }
    public bool ApprovalRequired
    {
        get; private set;
    }
    public bool IsActive
    {
        get; private set;
    }
}
