using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Infrastructure.Identity;
namespace PerfumexWms.Api.Controllers;
[ApiController,ApiVersion("1.0"),Route("api/v{version:apiVersion}/auth"),AllowAnonymous]
public sealed class AuthController(PasswordLoginService login,RefreshTokenService tokens):ControllerBase
{
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request,CancellationToken cancellationToken)
    {
        var userId=await login.FindAuthenticatedUserIdAsync(request.UserNameOrEmail,request.Password,cancellationToken);
        if(userId is null)return Unauthorized(new{error="invalid_credentials"});
        var tokenPair=await tokens.IssueAsync(userId.Value,cancellationToken);
        return tokenPair is null?Unauthorized():Ok(tokenPair);
    }
    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequest request,CancellationToken cancellationToken)
    {
        var pair=await tokens.RotateAsync(request.RefreshToken,cancellationToken);
        return pair is null?Unauthorized(new{error="invalid_refresh_token"}):Ok(pair);
    }
    [HttpPost("logout")]
    public async Task<IActionResult> Logout([FromBody] RefreshRequest request,CancellationToken cancellationToken)
    {
        await tokens.RevokeAsync(request.RefreshToken,cancellationToken);return NoContent();
    }
}
public sealed record LoginRequest(string UserNameOrEmail,string Password);
public sealed record RefreshRequest(string RefreshToken);
