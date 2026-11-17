namespace PerfumexWms.Application.Abstractions;

/// <summary>The user performing the current operation, used for audit and data isolation.</summary>
public interface ICurrentUser
{
    string UserId { get; }
    string? Username => UserId;
    Guid Id => Guid.TryParse(UserId, out var g) ? g : Guid.Empty;
    IReadOnlyCollection<Guid> CompanyIds => Array.Empty<Guid>();
    IReadOnlyCollection<Guid> BranchIds => Array.Empty<Guid>();
    IReadOnlyCollection<Guid> WarehouseIds => Array.Empty<Guid>();
    IReadOnlyCollection<(Guid CompanyId, Guid BranchId)> CompanyBranchScopes => Array.Empty<(Guid, Guid)>();
    IReadOnlyCollection<(Guid CompanyId, Guid WarehouseId)> CompanyWarehouseScopes => Array.Empty<(Guid, Guid)>();
    /// <summary>True only for an explicitly registered trusted background/migration identity.</summary>
    bool IsSystemContext => false;
}
