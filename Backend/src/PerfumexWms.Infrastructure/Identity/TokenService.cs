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
        claims.AddRange(user.Roles.Where(x=>x.Role.IsActive).Select(x=>new Claim(JwtClaimNames.Role,x.Role.Code)));
        claims.AddRange(user.Roles.Where(x=>x.Role.IsActive).SelectMany(x=>x.Role.Permissions).Where(x=>x.Permission.IsActive).Select(x=>x.Permission.Code).Distinct(StringComparer.Ordinal).Select(x=>new Claim(JwtClaimNames.Permission,x)));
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
    public static string HashRefreshToken(string token)=>Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    private void ValidateOptions()
    {
        if(string.IsNullOrWhiteSpace(_options.Issuer)||string.IsNullOrWhiteSpace(_options.Audience)) throw new InvalidOperationException("JWT issuer and audience must be configured.");
        if(Encoding.UTF8.GetByteCount(_options.SigningKey)<32) throw new InvalidOperationException("JWT signing key must be configured externally and contain at least 32 UTF-8 bytes.");
        if(_options.AccessTokenMinutes is <1 or >1440 || _options.RefreshTokenDays is <1 or >365) throw new InvalidOperationException("JWT access/refresh lifetimes are outside supported limits.");
    }
}
