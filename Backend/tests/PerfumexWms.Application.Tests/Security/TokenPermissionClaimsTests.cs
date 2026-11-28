using System.IdentityModel.Tokens.Jwt;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Application.Tests.Security;

/// <summary>
/// The access token stays small: admin roles carry no permission claims (they pass by role), and a module granted with
/// every catalog operation becomes one "Module.*" claim. One claim per code made an admin token about 16 KB, the default
/// request-header limit of IIS.
/// </summary>
public class TokenPermissionClaimsTests
{
    private static readonly string[] Operations = ["View", "Create", "Edit", "Delete"];

    private static (AppDbContext Db, TokenService Tokens) NewServices()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var options = Options.Create(new JwtOptions { SigningKey = new string('k', 48) });
        return (db, new TokenService(db, options));
    }

    private static async Task<Guid> UserWithRoleAsync(AppDbContext db, string roleCode, IEnumerable<string> grantedCodes)
    {
        foreach (var module in new[] { "Item", "Batch" })
        foreach (var operation in Operations)
        {
            db.Permissions.Add(new Permission($"{module}.{operation}", $"{operation} {module}", null, true, module, operation));
        }
        await db.SaveChangesAsync();

        var role = new Role(roleCode, roleCode);
        db.Roles.Add(role);
        var user = new User($"user-{roleCode}", $"{roleCode}@test.local", roleCode, isActive: true);
        db.Users.Add(user);
        await db.SaveChangesAsync();

        foreach (var code in grantedCodes)
        {
            db.RolePermissions.Add(new RolePermission(role.Id, db.Permissions.Single(p => p.Code == code).Id));
        }
        db.UserRoles.Add(new UserRole(user.Id, role.Id));
        await db.SaveChangesAsync();
        return user.Id;
    }

    private static async Task<List<string>> PermissionClaimsOfAsync(TokenService tokens, Guid userId)
    {
        var (pair, _) = await tokens.CreateAsync(userId);
        var token = new JwtSecurityTokenHandler().ReadJwtToken(pair.AccessToken);
        return token.Claims.Where(c => c.Type == JwtClaimNames.Permission).Select(c => c.Value).OrderBy(x => x).ToList();
    }

    [Theory]
    [InlineData("SYSTEM_ADMIN")]
    [InlineData("COMPANY_ADMIN")]
    public async Task Admin_token_carries_the_role_and_no_permission_claims(string adminRole)
    {
        var (db, tokens) = NewServices();
        var userId = await UserWithRoleAsync(db, adminRole, ["Item.View", "Item.Create", "Item.Edit", "Item.Delete", "Batch.View"]);

        var (pair, _) = await tokens.CreateAsync(userId);
        var token = new JwtSecurityTokenHandler().ReadJwtToken(pair.AccessToken);

        Assert.Empty(token.Claims.Where(c => c.Type == JwtClaimNames.Permission));
        Assert.Contains(token.Claims, c => c.Type == JwtClaimNames.Role && c.Value == adminRole);
    }

    [Fact]
    public async Task Module_with_every_operation_becomes_one_wildcard_claim()
    {
        var (db, tokens) = NewServices();
        var userId = await UserWithRoleAsync(db, "WAREHOUSE_MANAGER", ["Item.View", "Item.Create", "Item.Edit", "Item.Delete", "Batch.View"]);

        var claims = await PermissionClaimsOfAsync(tokens, userId);

        Assert.Equal(["Batch.View", "Item.*"], claims);
    }

    [Fact]
    public async Task Partly_granted_module_keeps_explicit_codes()
    {
        var (db, tokens) = NewServices();
        var userId = await UserWithRoleAsync(db, "PICKER", ["Item.View", "Item.Edit"]);

        var claims = await PermissionClaimsOfAsync(tokens, userId);

        Assert.Equal(["Item.Edit", "Item.View"], claims);
    }

    [Fact]
    public void Wildcard_claim_passes_the_server_side_permission_match()
    {
        Assert.True(CachedPermissionAuthorizer.MatchesPermission("Item.*", "Item.Delete"));
        Assert.False(CachedPermissionAuthorizer.MatchesPermission("Item.*", "Batch.View"));
    }
}
