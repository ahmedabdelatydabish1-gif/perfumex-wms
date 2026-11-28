using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using PerfumexWms.Api.Tests.Support;
using PerfumexWms.Infrastructure.Identity;
using Xunit;

namespace PerfumexWms.Api.Tests;

/// <summary>
/// tasks20 T012: the password-change token a user gets at login (when the password must be changed first) opens only
/// <c>POST /api/v1/auth/password/required-change</c>, and that endpoint opens for nothing else.
/// </summary>
public class ChallengeTokenTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    private const string RequiredChange = "/api/v1/auth/password/required-change";

    private string Token(Func<TokenService, string> create)
    {
        using var scope = factory.Services.CreateScope();
        return create(scope.ServiceProvider.GetRequiredService<TokenService>());
    }

    private static HttpRequestMessage Request(HttpMethod method, string url, string? token, object? body = null)
    {
        var request = new HttpRequestMessage(method, url);
        if (token is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (body is not null) request.Content = JsonContent.Create(body);
        return request;
    }

    [Theory]
    [InlineData("/api/v1/shipments?warehouseId=00000000-0000-0000-0000-000000000001")]
    [InlineData("/api/v1/approvals/inbox")]
    public async Task A_password_change_token_is_refused_on_full_session_endpoints(string url)
    {
        var token = Token(t => t.CreatePasswordChangeChallenge(Guid.NewGuid()));

        var response = await factory.CreateClient().SendAsync(Request(HttpMethod.Get, url, token));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    /// <summary>
    /// The policies themselves, from the real app's services. FullSession guards every controller, and the fallback policy
    /// (switched off in TestApiFactory) uses the same check for the login-only controllers such as Drafts and Lookups.
    /// </summary>
    [Theory]
    [InlineData("FullSession", null, true)]
    [InlineData("FullSession", "pwd_change", false)]
    [InlineData("FullSession", "mfa_pending", false)]
    [InlineData("PasswordChange", "pwd_change", true)]
    [InlineData("PasswordChange", "mfa_pending", false)]
    [InlineData("PasswordChange", null, false)]
    [InlineData("MfaChallenge", "pwd_change", false)]
    public async Task Each_token_kind_passes_only_its_own_policy(string policy, string? challengeClaim, bool allowed)
    {
        var claims = new List<System.Security.Claims.Claim> { new("sub", Guid.NewGuid().ToString()) };
        if (challengeClaim is not null) claims.Add(new(challengeClaim, "true"));
        var user = new System.Security.Claims.ClaimsPrincipal(new System.Security.Claims.ClaimsIdentity(claims, "Bearer"));
        using var scope = factory.Services.CreateScope();
        var authorization = scope.ServiceProvider.GetRequiredService<Microsoft.AspNetCore.Authorization.IAuthorizationService>();

        var result = await authorization.AuthorizeAsync(user, resource: null, policy);

        Assert.Equal(allowed, result.Succeeded);
    }

    [Fact]
    public async Task An_mfa_challenge_token_cannot_set_the_required_password()
    {
        var token = Token(t => t.CreateMfaChallenge(Guid.NewGuid()));

        var response = await factory.CreateClient().SendAsync(Request(HttpMethod.Post, RequiredChange, token, new { newPassword = "Strong-New-Pass-2026" }));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Setting_the_required_password_needs_a_token()
    {
        var response = await factory.CreateClient().SendAsync(Request(HttpMethod.Post, RequiredChange, null, new { newPassword = "Strong-New-Pass-2026" }));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task A_password_change_token_for_an_unknown_user_gets_not_found_not_a_session()
    {
        var token = Token(t => t.CreatePasswordChangeChallenge(Guid.NewGuid()));

        var response = await factory.CreateClient().SendAsync(Request(HttpMethod.Post, RequiredChange, token, new { newPassword = "Strong-New-Pass-2026" }));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
