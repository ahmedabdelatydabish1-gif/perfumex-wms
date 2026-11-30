using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;
using PerfumexWms.Api.Tests.Support;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Infrastructure.Ai;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;
using Xunit;

namespace PerfumexWms.Api.Tests;

/// <summary>tasks20 T061 to T063 and T076: the ai-tools registry, a permission check per tool, the call log, and the AI token.</summary>
public class AiToolTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    /// <summary>The tools (docs/AI_HOOKUP.md CP-1: the first twelve, plus supplier.risk from tasks20 T193) and the permission of the screen each wraps.</summary>
    public static TheoryData<string, string> Tools => new()
    {
        { "stock.available", "Inventory.View" },
        { "expiry.summary", "Inventory.View" },
        { "expiry.fefoList", "Inventory.View" },
        { "batch.trace", "Batch.View" },
        { "order.search", "SalesOrders.View" },
        { "allocation.preview", "Allocations.View" },
        { "replenishment.evaluate", "Replenishment.View" },
        { "warehouse.heatmap", "Warehouse.View" },
        { "exceptions.list", "Exceptions.View" },
        { "kpi.summary", "Report.View" },
        { "item.search", "Item.View" },
        { "customer.search", "Customer.View" },
        { "supplier.risk", "Supplier.View" }, // tasks20 T193
    };

    private static ClaimsPrincipal User(params Claim[] extra)
    {
        var claims = new List<Claim> { new("sub", Guid.NewGuid().ToString()), new("sid", Guid.NewGuid().ToString()) };
        claims.AddRange(extra);
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "Bearer", "sub", "role"));
    }

    [Fact]
    public void The_registry_has_exactly_the_listed_tools()
    {
        using var scope = factory.Services.CreateScope();
        var runner = scope.ServiceProvider.GetRequiredService<AiToolRunner>();
        var expected = Tools.Select(row => (string)row[0]).Order(StringComparer.Ordinal).ToList();
        Assert.Equal(expected, runner.All.Select(t => t.Name).Order(StringComparer.Ordinal).ToList());
        Assert.All(runner.All, tool => Assert.Contains(tool.Level, new[] { "read", "preview" }));
    }

    [Theory]
    [MemberData(nameof(Tools))]
    public void Each_tool_needs_the_permission_of_its_screen(string tool, string permission)
    {
        using var scope = factory.Services.CreateScope();
        Assert.Equal(permission, scope.ServiceProvider.GetRequiredService<AiToolRunner>().All.Single(t => t.Name == tool).Permission);
    }

    /// <summary>T076: a user without the tool's permission is refused (403 permission-denied) and the refusal is logged.</summary>
    [Theory]
    [MemberData(nameof(Tools))]
    public async Task A_user_without_the_permission_is_refused_and_the_call_is_logged(string tool, string permission)
    {
        _ = permission;
        var caller = User(new Claim("permission", "Brand.View"));
        using var scope = factory.Services.CreateScope();
        var runner = scope.ServiceProvider.GetRequiredService<AiToolRunner>();

        var error = await Assert.ThrowsAsync<AppException>(() => runner.RunAsync(tool, JsonDocument.Parse("{}").RootElement, caller, CancellationToken.None));

        Assert.Equal("permission-denied", error.Code);
        Assert.Equal(403, error.StatusCode);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var sub = caller.FindFirst("sub")!.Value;
        Assert.Contains(db.AiToolCalls, call => call.UserId == sub && call.Tool == tool && call.Outcome == "Denied" && call.ParamsHash.Length == 64);
    }

    [Theory]
    [MemberData(nameof(Tools))]
    public async Task A_user_with_the_permission_passes_the_check(string tool, string permission)
    {
        var caller = User(new Claim("permission", permission));
        using var scope = factory.Services.CreateScope();
        var authorization = scope.ServiceProvider.GetRequiredService<IAuthorizationService>();
        Assert.True((await authorization.AuthorizeAsync(caller, null, $"Permission:{permission}")).Succeeded, tool);
    }

    [Fact]
    public async Task The_list_shows_only_the_tools_the_caller_may_run()
    {
        using var scope = factory.Services.CreateScope();
        var list = await scope.ServiceProvider.GetRequiredService<AiToolRunner>().ListAsync(User(new Claim("permission", "Item.View"), new Claim("permission", "Customer.View")));
        Assert.Equal(["customer.search", "item.search"], list.Select(t => t.Name).ToList());
    }

    [Fact]
    public async Task A_tool_runs_logs_Ok_and_returns_tool_data_and_asOf()
    {
        var caller = User(new Claim("permission", "Item.View"));
        using var scope = factory.Services.CreateScope();
        var runner = scope.ServiceProvider.GetRequiredService<AiToolRunner>();

        var result = await runner.RunAsync("item.search", JsonDocument.Parse("""{ "search": "no-such-item-xyz" }""").RootElement, caller, CancellationToken.None);

        Assert.Equal("item.search", result.Tool);
        Assert.NotNull(result.Data);
        Assert.True(result.AsOf > DateTime.UtcNow.AddMinutes(-1));
        var sub = caller.FindFirst("sub")!.Value;
        Assert.Contains(scope.ServiceProvider.GetRequiredService<AppDbContext>().AiToolCalls, call => call.UserId == sub && call.Outcome == "Ok");
    }

    [Theory]
    [InlineData("item.search", """{ }""")]
    [InlineData("item.search", """{ "search": "a" }""")]
    [InlineData("expiry.fefoList", """{ "itemId": "not-a-guid", "requiredQuantity": 5 }""")]
    [InlineData("stock.available", """{ }""")]
    public async Task Bad_arguments_are_an_invalid_contract(string tool, string args)
    {
        using var scope = factory.Services.CreateScope();
        var runner = scope.ServiceProvider.GetRequiredService<AiToolRunner>();
        var error = await Assert.ThrowsAsync<AppException>(() => runner.RunAsync(tool, JsonDocument.Parse(args).RootElement, User(new Claim("role", "SYSTEM_ADMIN")), CancellationToken.None));
        Assert.Equal("invalid-contract", error.Code);
    }

    [Fact]
    public async Task An_unknown_tool_is_not_found()
    {
        using var scope = factory.Services.CreateScope();
        var error = await Assert.ThrowsAsync<AppException>(() => scope.ServiceProvider.GetRequiredService<AiToolRunner>()
            .RunAsync("sql.run", JsonDocument.Parse("{}").RootElement, User(new Claim("role", "SYSTEM_ADMIN")), CancellationToken.None));
        Assert.Equal(404, error.StatusCode);
    }

    [Fact]
    public async Task The_tool_endpoints_need_a_token()
    {
        var client = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/ai-tools")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/v1/ai-tools/item.search", new StringContent("{}", System.Text.Encoding.UTF8, "application/json"))).StatusCode);
    }

    // T047: the user's short-lived AI token.

    [Fact]
    public void The_AI_token_lives_at_most_ten_minutes_and_never_beyond_the_users_token()
    {
        using var scope = factory.Services.CreateScope();
        var tokens = scope.ServiceProvider.GetRequiredService<TokenService>();
        var longLived = User(new Claim("permission", "Item.View"), new Claim(JwtRegisteredClaimNames.Exp, DateTimeOffset.UtcNow.AddHours(1).ToUnixTimeSeconds().ToString()));
        var shortLived = User(new Claim(JwtRegisteredClaimNames.Exp, DateTimeOffset.UtcNow.AddMinutes(3).ToUnixTimeSeconds().ToString()));

        var first = new JwtSecurityTokenHandler().ReadJwtToken(tokens.CreateAiDelegationToken(longLived));
        var second = new JwtSecurityTokenHandler().ReadJwtToken(tokens.CreateAiDelegationToken(shortLived));

        Assert.True(first.ValidTo <= DateTime.UtcNow.AddMinutes(10).AddSeconds(5));
        Assert.True(first.ValidTo > DateTime.UtcNow.AddMinutes(9));
        Assert.True(second.ValidTo <= DateTime.UtcNow.AddMinutes(3).AddSeconds(5));
        Assert.Contains(first.Claims, c => c.Type == TokenService.AiDelegatedClaim && c.Value == "true");
        Assert.Contains(first.Claims, c => c.Type == "permission" && c.Value == "Item.View");
        Assert.Equal(longLived.FindFirst("sid")!.Value, first.Claims.Single(c => c.Type == "sid").Value);
    }

    [Fact]
    public void An_AI_token_cannot_be_made_from_another_AI_token()
    {
        using var scope = factory.Services.CreateScope();
        var tokens = scope.ServiceProvider.GetRequiredService<TokenService>();
        Assert.Throws<InvalidOperationException>(() => tokens.CreateAiDelegationToken(User(new Claim(TokenService.AiDelegatedClaim, "true"))));
    }

    [Theory]
    [InlineData("FullSession", false)]
    [InlineData("AiCaller", true)]
    public async Task The_AI_token_opens_only_the_AI_tool_endpoints(string policy, bool allowed)
    {
        using var scope = factory.Services.CreateScope();
        var authorization = scope.ServiceProvider.GetRequiredService<IAuthorizationService>();
        var aiToken = User(new Claim(TokenService.AiDelegatedClaim, "true"));
        Assert.Equal(allowed, (await authorization.AuthorizeAsync(aiToken, null, policy)).Succeeded);
        // A normal session passes both; a password-change challenge passes neither.
        Assert.True((await authorization.AuthorizeAsync(User(), null, policy)).Succeeded);
        Assert.False((await authorization.AuthorizeAsync(User(new Claim(TokenService.PasswordChangeClaim, "true")), null, policy)).Succeeded);
    }
}
