using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Persistence;
namespace PerfumexWms.Infrastructure.Identity;
public sealed class TokenService(AppDbContext db,IOptions<JwtOptions> options)
{
    private readonly JwtOptions _options=options.Value;
    public async Task<(TokenPair Pair, RefreshToken Record)> CreateAsync(Guid userId,Guid? familyId=null,CancellationToken cancellationToken=default)
    {
        ValidateOptions();
        var user=await db.Users.IgnoreQueryFilters().Include(x=>x.Roles.Where(link=>!link.IsDeleted)).ThenInclude(x=>x.Role).ThenInclude(x=>x.Permissions.Where(link=>!link.IsDeleted)).ThenInclude(x=>x.Permission)
            .SingleOrDefaultAsync(x=>x.Id==userId && x.IsActive,cancellationToken)
            ?? throw new InvalidOperationException("Active user was not found.");
        var now=DateTime.UtcNow;var accessExpiry=now.AddMinutes(_options.AccessTokenMinutes);var refreshExpiry=now.AddDays(_options.RefreshTokenDays);var effectiveFamilyId=familyId??Guid.NewGuid();
        var claims=new List<Claim>{new(JwtRegisteredClaimNames.Sub,user.Id.ToString()),new(JwtRegisteredClaimNames.Jti,Guid.NewGuid().ToString()),new("sid",effectiveFamilyId.ToString()),new(ClaimTypes.Name,user.UserName)};
        var activeRoles = user.Roles.Where(x => x.Role.IsActive).Select(x => x.Role).ToList();
        claims.AddRange(activeRoles.Select(x => new Claim(JwtClaimNames.Role, x.Code)));
        claims.AddRange((await PermissionClaimsAsync(activeRoles, cancellationToken)).Select(x => new Claim(JwtClaimNames.Permission, x)));
        var companyAssignments = await db.UserCompanies.IgnoreQueryFilters()
            .Where(x => x.UserId == user.Id && !x.IsDeleted)
            .Include(x => x.Company)
            .ToArrayAsync(cancellationToken);
        var branchAssignments = await db.UserBranches.IgnoreQueryFilters()
            .Where(x => x.UserId == user.Id && !x.IsDeleted)
            .Include(x => x.Branch).ThenInclude(x => x.Company)
            .ToArrayAsync(cancellationToken);
        var warehouseAssignments = await db.UserWarehouses.IgnoreQueryFilters()
            .Where(x => x.UserId == user.Id && !x.IsDeleted)
            .Include(x => x.Warehouse).ThenInclude(x => x.Branch).ThenInclude(x => x.Company)
            .ToArrayAsync(cancellationToken);
        companyAssignments = companyAssignments.Where(x => !x.Company.IsDeleted).ToArray();
        branchAssignments = branchAssignments.Where(x => !x.Branch.IsDeleted && !x.Branch.Company.IsDeleted).ToArray();
        warehouseAssignments = warehouseAssignments.Where(x => !x.Warehouse.IsDeleted && !x.Warehouse.Branch.IsDeleted && !x.Warehouse.Company.IsDeleted).ToArray();
        var assignedCompanyIds = companyAssignments.Select(x => x.CompanyId)
            .Concat(branchAssignments.Select(x => x.CompanyId))
            .Concat(warehouseAssignments.Select(x => x.CompanyId)).Distinct();
        claims.AddRange(assignedCompanyIds.Select(id=>new Claim(JwtClaimNames.CompanyId,id.ToString())));
        claims.AddRange(branchAssignments.Select(x=>new Claim(JwtClaimNames.BranchId,x.BranchId.ToString())));
        claims.AddRange(warehouseAssignments.Select(x=>new Claim(JwtClaimNames.WarehouseId,x.WarehouseId.ToString())));
        claims.AddRange(branchAssignments.Select(x=>new Claim(JwtClaimNames.CompanyBranch,$"{x.CompanyId:D}:{x.BranchId:D}")));
        claims.AddRange(warehouseAssignments.Select(x=>new Claim(JwtClaimNames.BranchId,x.Warehouse.BranchId.ToString())));
        claims.AddRange(warehouseAssignments.Select(x=>new Claim(JwtClaimNames.CompanyWarehouse,$"{x.CompanyId:D}:{x.WarehouseId:D}")));
        var key=new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.SigningKey));
        var token=new JwtSecurityToken(_options.Issuer,_options.Audience,claims,now,accessExpiry,new SigningCredentials(key,SecurityAlgorithms.HmacSha256));
        var access=new JwtSecurityTokenHandler().WriteToken(token);
        var raw=Convert.ToBase64String(RandomNumberGenerator.GetBytes(48)).TrimEnd('=').Replace('+','-').Replace('/','_');
        var hash=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw)));
        var record=new RefreshToken(user.Id,effectiveFamilyId,hash,refreshExpiry);
        return (new TokenPair(access,raw,accessExpiry,refreshExpiry),record);
    }
    public string CreateMfaChallenge(Guid userId)
    {
        ValidateOptions();
        var now=DateTime.UtcNow;var claims=new[]{new Claim(JwtRegisteredClaimNames.Sub,userId.ToString()),new Claim("mfa_pending","true"),new Claim(JwtRegisteredClaimNames.Jti,Guid.NewGuid().ToString())};
        var key=new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.SigningKey));
        return new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(_options.Issuer,_options.Audience,claims,now,now.AddMinutes(5),new SigningCredentials(key,SecurityAlgorithms.HmacSha256)));
    }
    /// <summary>Claim on the short-lived token of a user who must set a new password first. Such a token opens only that endpoint.</summary>
    public const string PasswordChangeClaim = "pwd_change";

    /// <summary>A 10-minute token for one call: setting the required new password. It carries no session, roles or permissions.</summary>
    public string CreatePasswordChangeChallenge(Guid userId)
    {
        ValidateOptions();
        var now = DateTime.UtcNow;
        var claims = new[] { new Claim(JwtRegisteredClaimNames.Sub, userId.ToString()), new Claim(PasswordChangeClaim, "true"), new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()) };
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.SigningKey));
        return new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(_options.Issuer, _options.Audience, claims, now, now.AddMinutes(10), new SigningCredentials(key, SecurityAlgorithms.HmacSha256)));
    }

    /// <summary>Claim on a user's short-lived AI token: the ai-service acts with exactly that user's rights, on the AI tools only.</summary>
    public const string AiDelegatedClaim = "ai_delegated";

    /// <summary>Longest life of an AI token (docs/AI_HOOKUP.md: 10 minutes at most).</summary>
    public static readonly TimeSpan AiTokenLifetime = TimeSpan.FromMinutes(10);

    private static readonly HashSet<string> NotCopiedToAiToken = new(StringComparer.Ordinal)
    {
        JwtRegisteredClaimNames.Jti, JwtRegisteredClaimNames.Exp, JwtRegisteredClaimNames.Nbf, JwtRegisteredClaimNames.Iat,
        JwtRegisteredClaimNames.Aud, JwtRegisteredClaimNames.Iss, AiDelegatedClaim, "mfa_pending", PasswordChangeClaim,
    };

    /// <summary>
    /// A token the backend gives the ai-service when it calls it for a signed-in user (assistant, extract, plans). It carries the
    /// same user, session, roles, permissions and data scope, lives at most 10 minutes and never beyond the user's own token, and
    /// is accepted only by the AI tool endpoints (policy AiCaller). Signing out ends it, because the session check still applies.
    /// </summary>
    public string CreateAiDelegationToken(ClaimsPrincipal user)
    {
        ValidateOptions();
        if (user.FindFirst("sid") is null || user.FindFirst(JwtRegisteredClaimNames.Sub) is null)
            throw new InvalidOperationException("An AI token needs a signed-in user with a session.");
        if (user.FindFirst(AiDelegatedClaim) is not null)
            throw new InvalidOperationException("An AI token cannot be made from another AI token.");
        var now = DateTime.UtcNow;
        var expires = now.Add(AiTokenLifetime);
        if (long.TryParse(user.FindFirst(JwtRegisteredClaimNames.Exp)?.Value, out var exp))
        {
            var userExpiry = DateTimeOffset.FromUnixTimeSeconds(exp).UtcDateTime;
            if (userExpiry < expires) expires = userExpiry;
        }
        if (expires <= now) throw new InvalidOperationException("The user's token has expired.");
        var claims = user.Claims.Where(claim => !NotCopiedToAiToken.Contains(claim.Type)).Select(claim => new Claim(claim.Type, claim.Value)).ToList();
        claims.Add(new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()));
        claims.Add(new Claim(AiDelegatedClaim, "true"));
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.SigningKey));
        return new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(_options.Issuer, _options.Audience, claims, now, expires, new SigningCredentials(key, SecurityAlgorithms.HmacSha256)));
    }

    /// <summary>Roles that pass every permission check by role (see PermissionAuthorizationHandler).</summary>
    public static readonly IReadOnlySet<string> AdminRoleCodes = new HashSet<string>(["SYSTEM_ADMIN", "COMPANY_ADMIN"], StringComparer.OrdinalIgnoreCase);

    /// <summary>
    /// The permission claims for the token. Admin roles get none: they pass every check by role, and one claim per code made
    /// an admin token about 16 KB, the default request-header limit of IIS (http.sys). For other users a module granted with
    /// every operation of the catalog becomes one "Module.*" claim, which MatchesPermission and the frontend understand.
    /// </summary>
    internal async Task<IReadOnlyList<string>> PermissionClaimsAsync(IReadOnlyCollection<Role> activeRoles, CancellationToken cancellationToken)
    {
        if (activeRoles.Any(role => AdminRoleCodes.Contains(role.Code)))
        {
            return [];
        }

        var granted = activeRoles.SelectMany(role => role.Permissions)
            .Select(link => link.Permission)
            .Where(permission => permission.IsActive)
            .DistinctBy(permission => permission.Code, StringComparer.Ordinal)
            .ToList();
        if (granted.Count == 0)
        {
            return [];
        }

        var modules = granted.Select(permission => permission.Module).Distinct().ToList();
        var catalog = await db.Permissions.AsNoTracking()
            .Where(permission => permission.IsActive && modules.Contains(permission.Module))
            .Select(permission => new { permission.Module, permission.Code })
            .ToListAsync(cancellationToken);

        var result = new List<string>();
        foreach (var module in granted.GroupBy(permission => permission.Module))
        {
            var all = catalog.Where(item => item.Module == module.Key).Select(item => item.Code).ToHashSet(StringComparer.Ordinal);
            var mine = module.Select(permission => permission.Code).ToHashSet(StringComparer.Ordinal);
            if (all.Count > 1 && all.SetEquals(mine))
            {
                result.Add($"{module.Key}.*");
            }
            else
            {
                result.AddRange(mine.Order(StringComparer.Ordinal));
            }
        }

        return result;
    }

    public static string HashRefreshToken(string token)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    private void ValidateOptions()
    {
        if(string.IsNullOrWhiteSpace(_options.Issuer)||string.IsNullOrWhiteSpace(_options.Audience)) throw new InvalidOperationException("JWT issuer and audience must be configured.");
        if(Encoding.UTF8.GetByteCount(_options.SigningKey)<32) throw new InvalidOperationException("JWT signing key must be configured externally and contain at least 32 UTF-8 bytes.");
        if(_options.AccessTokenMinutes is <1 or >1440 || _options.RefreshTokenDays is <1 or >365) throw new InvalidOperationException("JWT access/refresh lifetimes are outside supported limits.");
    }
}
