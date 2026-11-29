using Microsoft.AspNetCore.Http;
using System.Security.Claims;
using PerfumexWms.Application.Abstractions;
namespace PerfumexWms.Infrastructure.Identity;
public sealed class HttpCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;
    public string UserId => Principal?.FindFirst("sub")?.Value
        ?? Principal?.FindFirst(ClaimTypes.NameIdentifier)?.Value
        ?? "system";
    /// <summary>The user name from the token (shown on records such as recall steps); the id stays the audit actor.</summary>
    public string? Username => Principal?.FindFirst(ClaimTypes.Name)?.Value ?? Principal?.FindFirst("unique_name")?.Value ?? UserId;
    public bool IsSystemContext => Principal?.IsInRole("SYSTEM_ADMIN") == true
        || Principal?.HasClaim(JwtClaimNames.Role, "SYSTEM_ADMIN") == true
        || Principal?.HasClaim(ClaimTypes.Role, "SYSTEM_ADMIN") == true;
    public IReadOnlyCollection<Guid> CompanyIds => ReadIds(JwtClaimNames.CompanyId);
    public IReadOnlyCollection<Guid> BranchIds => ReadIds(JwtClaimNames.BranchId);
    public IReadOnlyCollection<Guid> WarehouseIds => ReadIds(JwtClaimNames.WarehouseId);
    public IReadOnlyCollection<(Guid CompanyId, Guid BranchId)> CompanyBranchScopes => ReadPairs(JwtClaimNames.CompanyBranch);
    public IReadOnlyCollection<(Guid CompanyId, Guid WarehouseId)> CompanyWarehouseScopes => ReadPairs(JwtClaimNames.CompanyWarehouse);
    private IReadOnlyCollection<Guid> ReadIds(string claimType) => Principal?.FindAll(claimType)
        .Select(x => Guid.TryParse(x.Value, out var id) ? id : Guid.Empty)
        .Where(x => x != Guid.Empty).Distinct().ToArray() ?? Array.Empty<Guid>();
    private IReadOnlyCollection<(Guid, Guid)> ReadPairs(string claimType) => Principal?.FindAll(claimType)
        .Select(x => x.Value.Split(':'))
        .Where(parts => parts.Length == 2 && Guid.TryParse(parts[0], out _) && Guid.TryParse(parts[1], out _))
        .Select(parts => (Guid.Parse(parts[0]), Guid.Parse(parts[1])))
        .Distinct().ToArray() ?? Array.Empty<(Guid, Guid)>();
}
