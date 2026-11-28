using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using PerfumexWms.Infrastructure.Identity;
namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/auth")]
public sealed class AuthController(PasswordLoginService login, RefreshTokenService tokens, MfaService mfa, TokenService tokenService, UserSessionService sessions) : ControllerBase
{
    [HttpPost("login"), AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        var userId = await login.FindAuthenticatedUserIdAsync(request.UserNameOrEmail, request.Password, cancellationToken);
        if (userId is null)
            return Unauthorized(new
            {
                error = "invalid_credentials"
            });
        if (await mfa.IsEnabledAsync(userId.Value, cancellationToken))
            return Ok(new
            {
                mfaRequired = true,
                mfaChallengeToken = tokenService.CreateMfaChallenge(userId.Value)
            });
        var tokenPair = await tokens.IssueAsync(userId.Value, cancellationToken);
        return tokenPair is null ? Unauthorized() : Ok(new
        {
            mfaRequired = false,
            tokens = tokenPair
        });
    }
    [HttpPost("mfa/verify-login"), Authorize(Policy = "MfaChallenge")]
    public async Task<IActionResult> VerifyLogin([FromBody] MfaCodeRequest request, CancellationToken cancellationToken)
    {
        if (!string.Equals(User.FindFirst("mfa_pending")?.Value, "true", StringComparison.Ordinal))
            return Forbid();
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
            return Unauthorized(new
            {
                error = "invalid_mfa_code"
            });
        if (!await mfa.VerifyLoginAsync(userId, request.Code, cancellationToken))
        {
            await sessions.RecordFailedLoginAsync(userId, userId.ToString("D"), "invalid_mfa_code", cancellationToken);
            return Unauthorized(new
            {
                error = "invalid_mfa_code"
            });
        }
        var pair = await tokens.IssueAsync(userId, cancellationToken);
        return pair is null ? Unauthorized() : Ok(pair);
    }
    [HttpPost("mfa/enrollment"), Authorize(Policy = "FullSession")]
    public async Task<IActionResult> BeginMfaEnrollment(CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
            return Unauthorized();
        return Ok(await mfa.BeginEnrollmentAsync(userId, cancellationToken));
    }
    [HttpPost("mfa/enrollment/confirm"), Authorize(Policy = "FullSession")]
    public async Task<IActionResult> ConfirmMfaEnrollment([FromBody] MfaCodeRequest request, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
            return Unauthorized();
        var recovery = await mfa.ConfirmEnrollmentAsync(userId, request.Code, cancellationToken);
        return recovery is null ? BadRequest(new
        {
            error = "invalid_mfa_code"
        }) : Ok(new
        {
            recoveryCodes = recovery
        });
    }
    [HttpPost("mfa/disable"), Authorize(Policy = "FullSession")]
    public async Task<IActionResult> DisableMfa([FromBody] MfaCodeRequest request, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(User.FindFirst("sub")?.Value, out var userId))
            return Unauthorized();
        return await mfa.DisableAsync(userId, request.Code, cancellationToken) ? NoContent() : BadRequest(new
        {
            error = "invalid_mfa_code"
        });
    }
    [HttpPost("refresh"), AllowAnonymous]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequest request, CancellationToken cancellationToken)
    {
        var pair = await tokens.RotateAsync(request.RefreshToken, cancellationToken);
        return pair is null ? Unauthorized(new
        {
            error = "invalid_refresh_token"
        }) : Ok(pair);
    }
    [HttpPost("logout"), AllowAnonymous]
    public async Task<IActionResult> Logout([FromBody] RefreshRequest request, CancellationToken cancellationToken)
    {
        await tokens.RevokeAsync(request.RefreshToken, cancellationToken);
        return NoContent();
    }
}
public sealed record LoginRequest(string UserNameOrEmail, string Password);
public sealed record RefreshRequest(string RefreshToken);
public sealed record MfaCodeRequest(string Code);


