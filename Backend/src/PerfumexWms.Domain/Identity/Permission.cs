using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Identity;

/// <summary>A permission catalog entry that can be granted to a role.</summary>
public sealed class Permission : BaseEntity
{
    private Permission() { }

    public Permission(string code, string name, string? description = null, bool isActive = true, string? module = null, string? operation = null)
    {
        Code = code;
        Name = name;
        Description = description;
        IsActive = isActive;
        Module = module ?? code.Split('.', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "General";
        Operation = operation ?? code.Split('.', StringSplitOptions.RemoveEmptyEntries).Skip(1).FirstOrDefault() ?? "View";
    }

    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public string Module { get; private set; } = "General";
    public string Operation { get; private set; } = "View";
    public bool IsActive { get; private set; } = true;
    public void UpdateDetails(string name, string? description, bool isActive)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Trim().Length > 200) throw new ArgumentException("Permission name is required and must be at most 200 characters.", nameof(name));
        if (description?.Length > 500) throw new ArgumentException("Description cannot exceed 500 characters.", nameof(description));
        Name = name.Trim(); Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim(); IsActive = isActive;
    }
    public ICollection<RolePermission> Roles { get; private set; } = new List<RolePermission>();
}
