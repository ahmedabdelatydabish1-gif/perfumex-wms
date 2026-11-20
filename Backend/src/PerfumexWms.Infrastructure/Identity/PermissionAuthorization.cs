using System.Collections.Concurrent;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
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
        if (!Guid.TryParse(context.User.FindFirst("sub")?.Value, out var userId)) return;
        if (await authorizer.HasPermissionAsync(userId, requirement.Code)) context.Succeed(requirement);
    }
}

public sealed class PermissionPolicyProvider(IOptions<AuthorizationOptions> options) : IAuthorizationPolicyProvider
{
    private readonly DefaultAuthorizationPolicyProvider _fallback = new(options);
    public Task<AuthorizationPolicy> GetDefaultPolicyAsync() => _fallback.GetDefaultPolicyAsync();
    public Task<AuthorizationPolicy?> GetFallbackPolicyAsync() => _fallback.GetFallbackPolicyAsync();
    public Task<AuthorizationPolicy?> GetPolicyAsync(string name)
    {
        if (!name.StartsWith("Permission:", StringComparison.Ordinal)) return _fallback.GetPolicyAsync(name);
        var code = name["Permission:".Length..];
        if (string.IsNullOrWhiteSpace(code)) return Task.FromResult<AuthorizationPolicy?>(null);
        return Task.FromResult<AuthorizationPolicy?>(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().AddRequirements(new PermissionRequirement(code)).Build());
    }
}

public sealed class CachedPermissionAuthorizer(AppDbContext db, IMemoryCache cache) : IPermissionAuthorizer
{
    public void Invalidate(Guid userId) { Versions.AddOrUpdate(userId, 1, (_, v) => v + 1); }
    public void InvalidateAll() => Interlocked.Increment(ref GlobalVersion);
    private static long GlobalVersion;
    private static readonly ConcurrentDictionary<Guid, long> Versions = new();
    private static readonly TimeSpan CacheDuration = TimeSpan.FromMinutes(2);

    public async Task<bool> HasPermissionAsync(Guid userId, string permissionCode, CancellationToken cancellationToken = default)
    {
        var version = Versions.GetOrAdd(userId, 0);
        var global = Volatile.Read(ref GlobalVersion);
        var key = $"permission:{userId:D}:{global}:{version}:{permissionCode}";
        if (cache.TryGetValue(key, out bool cached)) return cached;

        // 1. System and Company Administrators bypass all permission checks
        var isSysAdmin = await db.UserRoles.AsNoTracking()
            .AnyAsync(ur => ur.UserId == userId && ur.Role.IsActive && (ur.Role.Code == "SYSTEM_ADMIN" || ur.Role.Code == "COMPANY_ADMIN") && ur.User.IsActive, cancellationToken);

        if (isSysAdmin)
        {
            cache.Set(key, true, new MemoryCacheEntryOptions().SetAbsoluteExpiration(CacheDuration));
            return true;
        }

        // 2. Load active permissions for this user
        var userPerms = await db.UserRoles.AsNoTracking()
            .Where(ur => ur.UserId == userId && ur.Role.IsActive && ur.User.IsActive)
            .SelectMany(ur => ur.Role.Permissions)
            .Where(rp => rp.Permission.IsActive)
            .Select(rp => new { rp.Permission.Code, rp.Permission.Module, rp.Permission.Operation })
            .ToListAsync(cancellationToken);

        // 3. Match exact code or module hierarchy
        var allowed = userPerms.Any(p =>
            p.Code.Equals(permissionCode, StringComparison.OrdinalIgnoreCase) ||
            (permissionCode.StartsWith(p.Module + ".", StringComparison.OrdinalIgnoreCase) && (
                (p.Operation == "View" && permissionCode.EndsWith(".View", StringComparison.OrdinalIgnoreCase)) ||
                (p.Operation == "Create" && (permissionCode.EndsWith(".Create", StringComparison.OrdinalIgnoreCase) || permissionCode.EndsWith(".Start", StringComparison.OrdinalIgnoreCase) || permissionCode.EndsWith(".Schedule", StringComparison.OrdinalIgnoreCase))) ||
                (p.Operation == "Edit" && (permissionCode.EndsWith(".Update", StringComparison.OrdinalIgnoreCase) || permissionCode.EndsWith(".Execute", StringComparison.OrdinalIgnoreCase) || permissionCode.EndsWith(".Post", StringComparison.OrdinalIgnoreCase))) ||
                (p.Operation == "Approve" && permissionCode.EndsWith(".Approve", StringComparison.OrdinalIgnoreCase))
            ))
        );

        cache.Set(key, allowed, new MemoryCacheEntryOptions().SetAbsoluteExpiration(CacheDuration));
        return allowed;
    }
}
