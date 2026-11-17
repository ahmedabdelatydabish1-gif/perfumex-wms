using System.Security.Claims;
using PerfumexWms.Application.Abstractions;
namespace PerfumexWms.Infrastructure.Identity;
public sealed class HttpCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    public string UserId => accessor.HttpContext?.User.FindFirst("sub")?.Value
        ?? accessor.HttpContext?.User.FindFirst(ClaimTypes.NameIdentifier)?.Value
        ?? "system";
}
