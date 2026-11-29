using System.Collections.Concurrent;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Identity;

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = false, Inherited = true)]
public sealed class HasPermissionAttribute(string permissionCode) : AuthorizeAttribute($"Permission:{permissionCode}")
{
    public string PermissionCode { get; } = permissionCode;
}

public sealed class PermissionRequirement(string code) : IAuthorizationRequirement
{
    public string Code { get; } = code;
}

public sealed class PermissionAuthorizationHandler(IPermissionAuthorizer authorizer) : AuthorizationHandler<PermissionRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, PermissionRequirement requirement)
    {
        // 1. System and Company Administrators bypass all permission checks directly from token claims
        if (context.User.IsInRole("SYSTEM_ADMIN") ||
            context.User.IsInRole("COMPANY_ADMIN") ||
            context.User.HasClaim(c => (c.Type == "role" || c.Type == ClaimTypes.Role || c.Type == JwtClaimNames.Role) &&
                                       (string.Equals(c.Value, "SYSTEM_ADMIN", StringComparison.OrdinalIgnoreCase) ||
                                        string.Equals(c.Value, "COMPANY_ADMIN", StringComparison.OrdinalIgnoreCase))))
        {
            context.Succeed(requirement);
            return;
        }

        // 2. Direct claim check: check if token carries the permission code or an equivalent hierarchy
        var claimPerms = context.User.FindAll(c => c.Type == "permission" || c.Type == JwtClaimNames.Permission)
            .Select(c => c.Value);
        if (claimPerms.Any(code => CachedPermissionAuthorizer.MatchesPermission(code, requirement.Code)))
        {
            context.Succeed(requirement);
            return;
        }

        // 3. Fallback to cached DB authorizer with robust sub / NameIdentifier resolution
        var subValue = context.User.FindFirst("sub")?.Value
            ?? context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? context.User.FindFirst(System.IdentityModel.Tokens.Jwt.JwtRegisteredClaimNames.Sub)?.Value;

        if (Guid.TryParse(subValue, out var userId))
        {
            if (await authorizer.HasPermissionAsync(userId, requirement.Code))
            {
                context.Succeed(requirement);
            }
        }
    }
}

public sealed class PermissionPolicyProvider(IOptions<AuthorizationOptions> options) : IAuthorizationPolicyProvider
{
    private readonly DefaultAuthorizationPolicyProvider _fallback = new(options);
    public Task<AuthorizationPolicy> GetDefaultPolicyAsync() => _fallback.GetDefaultPolicyAsync();
    public Task<AuthorizationPolicy?> GetFallbackPolicyAsync() => _fallback.GetFallbackPolicyAsync();
    public Task<AuthorizationPolicy?> GetPolicyAsync(string name)
    {
        if (!name.StartsWith("Permission:", StringComparison.Ordinal))
            return _fallback.GetPolicyAsync(name);
        var code = name["Permission:".Length..];
        if (string.IsNullOrWhiteSpace(code))
            return Task.FromResult<AuthorizationPolicy?>(null);
        return Task.FromResult<AuthorizationPolicy?>(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().AddRequirements(new PermissionRequirement(code)).Build());
    }
}

public sealed class CachedPermissionAuthorizer(AppDbContext db, IMemoryCache cache) : IPermissionAuthorizer
{
    public void Invalidate(Guid userId)
    {
        Versions.AddOrUpdate(userId, 1, (_, v) => v + 1);
    }
    public void InvalidateAll() => Interlocked.Increment(ref GlobalVersion);
    private static long GlobalVersion;
    private static readonly ConcurrentDictionary<Guid, long> Versions = new();
    private static readonly TimeSpan CacheDuration = TimeSpan.FromMinutes(2);

    public async Task<bool> HasPermissionAsync(Guid userId, string permissionCode, CancellationToken cancellationToken = default)
    {
        var version = Versions.GetOrAdd(userId, 0);
        var global = Volatile.Read(ref GlobalVersion);
        var key = $"permission:{userId:D}:{global}:{version}:{permissionCode}";
        if (cache.TryGetValue(key, out bool cached))
            return cached;

        // 1. System and Company Administrators bypass all permission checks
        var isSysAdmin = await db.UserRoles.AsNoTracking()
            .AnyAsync(ur => ur.UserId == userId && ur.Role.IsActive && ur.User.IsActive &&
                           (ur.Role.Code == "SYSTEM_ADMIN" || ur.Role.Code == "COMPANY_ADMIN"), cancellationToken);

        if (isSysAdmin)
        {
            cache.Set(key, true, new MemoryCacheEntryOptions().SetAbsoluteExpiration(CacheDuration));
            return true;
        }

        // 2. Load active permissions for this user
        var userPerms = await db.UserRoles.AsNoTracking()
            .Where(ur => ur.UserId == userId && ur.Role.IsActive && ur.User.IsActive)
            .SelectMany(ur => ur.Role.Permissions)
            .Where(rp => rp.Permission.IsActive && !rp.IsDeleted)
            .Select(rp => rp.Permission.Code)
            .ToListAsync(cancellationToken);

        // 3. Match exact code or module hierarchy / equivalence
        var allowed = userPerms.Any(code => MatchesPermission(code, permissionCode));

        cache.Set(key, allowed, new MemoryCacheEntryOptions().SetAbsoluteExpiration(CacheDuration));
        return allowed;
    }

    public static bool MatchesPermission(string userPermCode, string requiredCode)
    {
        if (string.Equals(userPermCode, requiredCode, StringComparison.OrdinalIgnoreCase))
            return true;

        var userParts = userPermCode.Split('.');
        var reqParts = requiredCode.Split('.');
        if (userParts.Length == 0 || reqParts.Length == 0)
            return false;

        // The module is everything before the last dot ("Ai.Cards.View" -> Ai.Cards). A user's module covers the same module and
        // any module under it: "Inbound.View" covers "Inbound.GRN.View" (as before), but "Ai.Cards.View" no longer covers
        // "Ai.Policy.View", which comparing only the first segment allowed.
        var userModule = ModuleOf(userParts);
        var reqModule = ModuleOf(reqParts);

        if (!reqModule.Equals(userModule, StringComparison.OrdinalIgnoreCase)
            && !reqModule.StartsWith(userModule + ".", StringComparison.OrdinalIgnoreCase))
            return false;

        // If user has full module access (e.g. "Inbound.*", "Inbound.All", "Ai.Cards.*")
        if (userParts.Length > 1 && (userParts[^1].Equals("*", StringComparison.OrdinalIgnoreCase) || userParts[^1].Equals("All", StringComparison.OrdinalIgnoreCase)))
            return true;

        var userOp = userParts[^1];
        var reqOp = reqParts[^1];

        // Operation equivalence
        if (string.Equals(userOp, reqOp, StringComparison.OrdinalIgnoreCase))
            return true;

        if (userOp.Equals("View", StringComparison.OrdinalIgnoreCase) &&
            (reqOp.EndsWith("View", StringComparison.OrdinalIgnoreCase) || reqOp.Equals("List", StringComparison.OrdinalIgnoreCase) || reqOp.Equals("Get", StringComparison.OrdinalIgnoreCase)))
            return true;

        if (userOp.Equals("Create", StringComparison.OrdinalIgnoreCase) &&
            (reqOp.EndsWith("Create", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Start", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Schedule", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Import", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Generate", StringComparison.OrdinalIgnoreCase)))
            return true;

        if (userOp.Equals("Edit", StringComparison.OrdinalIgnoreCase) &&
            (reqOp.EndsWith("Edit", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Update", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Execute", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Post", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Manage", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Close", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Resolve", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Scan", StringComparison.OrdinalIgnoreCase)))
            return true;

        if (userOp.Equals("Approve", StringComparison.OrdinalIgnoreCase) &&
            (reqOp.EndsWith("Approve", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Confirm", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Review", StringComparison.OrdinalIgnoreCase)))
            return true;

        if (userOp.Equals("Delete", StringComparison.OrdinalIgnoreCase) &&
            (reqOp.EndsWith("Delete", StringComparison.OrdinalIgnoreCase) || reqOp.EndsWith("Cancel", StringComparison.OrdinalIgnoreCase)))
            return true;

        return false;
    }

    /// <summary>The module of a code with its first segment normalized (Receiving -> inbound, ...): everything before the last dot.</summary>
    private static string ModuleOf(string[] parts)
    {
        var first = NormalizeModule(parts[0]);
        return parts.Length <= 2 ? first : first + "." + string.Join('.', parts[1..^1]).ToLowerInvariant();
    }

    private static string NormalizeModule(string module)
    {
        return module.ToLowerInvariant() switch
        {
            "inbound" or "receiving" => "inbound",
            "quality" or "qc" or "authenticity" => "quality",
            "inventory" or "stock" => "inventory",
            "salesorders" or "salesorder" => "salesorders",
            "transfers" or "transfer" => "transfers",
            "shipments" or "shipping" => "shipping",
            "exceptions" or "exception" => "exceptions",
            "tasks" or "task" => "tasks",
            "serials" or "serial" => "serial",
            _ => module.ToLowerInvariant()
        };
    }
}
