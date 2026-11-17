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
[AttributeUsage(AttributeTargets.Class|AttributeTargets.Method,AllowMultiple=false,Inherited=true)]
public sealed class HasPermissionAttribute(string permissionCode):AuthorizeAttribute($"Permission:{permissionCode}")
{
    public string PermissionCode { get; }=permissionCode;
}
public sealed class PermissionRequirement(string code):IAuthorizationRequirement
{
    public string Code { get; }=code;
}
public sealed class PermissionAuthorizationHandler(IPermissionAuthorizer authorizer):AuthorizationHandler<PermissionRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context,PermissionRequirement requirement)
    {
        if(!Guid.TryParse(context.User.FindFirst("sub")?.Value,out var userId))return;
        if(await authorizer.HasPermissionAsync(userId,requirement.Code))context.Succeed(requirement);
    }
}
public sealed class PermissionPolicyProvider(IOptions<AuthorizationOptions> options):IAuthorizationPolicyProvider
{
    private readonly DefaultAuthorizationPolicyProvider _fallback=new(options);
    public Task<AuthorizationPolicy> GetDefaultPolicyAsync()=>_fallback.GetDefaultPolicyAsync();
    public Task<AuthorizationPolicy?> GetFallbackPolicyAsync()=>_fallback.GetFallbackPolicyAsync();
    public Task<AuthorizationPolicy?> GetPolicyAsync(string name)
    {
        if(!name.StartsWith("Permission:",StringComparison.Ordinal))return _fallback.GetPolicyAsync(name);
        var code=name["Permission:".Length..];
        if(string.IsNullOrWhiteSpace(code))return Task.FromResult<AuthorizationPolicy?>(null);
        return Task.FromResult<AuthorizationPolicy?>(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().AddRequirements(new PermissionRequirement(code)).Build());
    }
}
public sealed class CachedPermissionAuthorizer(AppDbContext db,IMemoryCache cache):IPermissionAuthorizer
{
    public void Invalidate(Guid userId){Versions.AddOrUpdate(userId,1,(_,v)=>v+1);}
    public void InvalidateAll()=>Interlocked.Increment(ref GlobalVersion);
    private static long GlobalVersion;
    private static readonly ConcurrentDictionary<Guid,long> Versions=new();
    private static readonly TimeSpan CacheDuration=TimeSpan.FromMinutes(2);
    public async Task<bool> HasPermissionAsync(Guid userId,string permissionCode,CancellationToken cancellationToken=default)
    {
        var version=Versions.GetOrAdd(userId,0);var global=Volatile.Read(ref GlobalVersion);var key=$"permission:{userId:D}:{global}:{version}:{permissionCode}";
        if(cache.TryGetValue(key,out bool cached))return cached;
        var allowed=await db.UserRoles.AsNoTracking().Where(ur=>ur.UserId==userId&&ur.Role.IsActive&&ur.User.IsActive)
            .SelectMany(ur=>ur.Role.Permissions).AnyAsync(rp=>rp.Permission.IsActive&&rp.Permission.Code==permissionCode,cancellationToken);
        cache.Set(key,allowed,new MemoryCacheEntryOptions().SetAbsoluteExpiration(CacheDuration));return allowed;
    }
}
