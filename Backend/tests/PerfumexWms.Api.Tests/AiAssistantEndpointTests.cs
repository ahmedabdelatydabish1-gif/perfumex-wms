using System.Net;
using System.Reflection;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using PerfumexWms.Api.Controllers;
using PerfumexWms.Api.Tests.Support;
using PerfumexWms.Application.Ai;
using PerfumexWms.Infrastructure.Identity;
using Xunit;

namespace PerfumexWms.Api.Tests;

/// <summary>tasks20 T107 (text-to-SQL removed) and T109 (the assistant refuses a user without Ai.Assistant.Use), and the job endpoint.</summary>
public class AiAssistantEndpointTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    private static string PermissionOf(Type controller, string action) =>
        controller.GetMethod(action)!.GetCustomAttribute<HasPermissionAttribute>()!.PermissionCode;

    [Fact]
    public void The_assistant_needs_Ai_Assistant_Use_and_starting_a_job_needs_Ai_Cards_Decide()
    {
        Assert.Equal(AiPermissions.AssistantUse, PermissionOf(typeof(AiAssistantController), nameof(AiAssistantController.Ask)));
        Assert.Equal(AiPermissions.CardsDecide, PermissionOf(typeof(AiJobsController), nameof(AiJobsController.Run)));
    }

    [Fact]
    public async Task A_user_without_Ai_Assistant_Use_is_refused_and_one_with_it_passes()
    {
        using var scope = factory.Services.CreateScope();
        var authorization = scope.ServiceProvider.GetRequiredService<IAuthorizationService>();
        ClaimsPrincipal User(string permission) => new(new ClaimsIdentity(
            [new Claim("sub", Guid.NewGuid().ToString()), new Claim("sid", Guid.NewGuid().ToString()), new Claim("permission", permission)], "Bearer", "sub", "role"));

        Assert.False((await authorization.AuthorizeAsync(User("Inventory.View"), null, $"Permission:{AiPermissions.AssistantUse}")).Succeeded);
        Assert.False((await authorization.AuthorizeAsync(User(AiPermissions.CardsView), null, $"Permission:{AiPermissions.AssistantUse}")).Succeeded);
        Assert.True((await authorization.AuthorizeAsync(User(AiPermissions.AssistantUse), null, $"Permission:{AiPermissions.AssistantUse}")).Succeeded);
    }

    [Fact]
    public async Task The_assistant_and_the_jobs_need_a_token()
    {
        var client = factory.CreateClient();
        var body = new StringContent("""{ "message": "hello" }""", System.Text.Encoding.UTF8, "application/json");
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/v1/ai/assistant/ask", body)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/v1/ai/jobs/morning-brief/run", new StringContent("{}", System.Text.Encoding.UTF8, "application/json"))).StatusCode);
    }

    [Fact]
    public void The_v1_text_to_sql_endpoint_is_gone()
    {
        var routes = typeof(AiAssistantController).Assembly.GetTypes()
            .Where(t => typeof(ControllerBase).IsAssignableFrom(t))
            .SelectMany(t => t.GetCustomAttributes<RouteAttribute>().Select(r => r.Template));
        Assert.DoesNotContain(routes, r => r.Contains("ai-assistant", StringComparison.OrdinalIgnoreCase));
        Assert.Null(typeof(AiAssistantController).Assembly.GetType("PerfumexWms.Api.Ai.ReadOnlySqlGuard"));
    }
}
