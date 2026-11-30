using System.Net;
using System.Reflection;
using Microsoft.AspNetCore.Mvc.Routing;
using PerfumexWms.Api.Controllers;
using PerfumexWms.Api.Tests.Support;
using PerfumexWms.Infrastructure.Identity;
using Xunit;

namespace PerfumexWms.Api.Tests;

/// <summary>
/// The controllers added in Phases 4 to 7 (rule 2): every action declares a permission, the controller needs a full session, and a call
/// without a token is refused.
/// </summary>
public class NewControllerSecurityTests(TestApiFactory factory) : IClassFixture<TestApiFactory>
{
    public static TheoryData<Type> Controllers => new()
    {
        typeof(InsightsController), typeof(ReportSchedulesController), typeof(ErpController), typeof(WebhooksController),
        typeof(ComplianceRecordsController), typeof(VisionController), typeof(AiPlansController), typeof(ShippingDocumentsController), typeof(DemoController),
    };

    [Theory]
    [MemberData(nameof(Controllers))]
    public void Every_action_declares_a_permission_and_the_controller_needs_a_full_session(Type controller)
    {
        var authorize = controller.GetCustomAttributes<Microsoft.AspNetCore.Authorization.AuthorizeAttribute>();
        Assert.Contains(authorize, a => a.Policy == "FullSession");
        var actions = controller.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly)
            .Where(m => m.GetCustomAttributes<HttpMethodAttribute>().Any()).ToList();
        Assert.NotEmpty(actions);
        Assert.All(actions, a => Assert.NotNull(a.GetCustomAttribute<HasPermissionAttribute>()));
    }

    [Theory]
    [InlineData("GET", "/api/v1/insights/supplier-risk")]
    [InlineData("POST", "/api/v1/insights/scans/slow-stock/00000000-0000-0000-0000-000000000001")]
    [InlineData("POST", "/api/v1/insights/messages")]
    [InlineData("GET", "/api/v1/report-schedules")]
    [InlineData("POST", "/api/v1/erp/orders")]
    [InlineData("POST", "/api/v1/integration/webhooks")]
    [InlineData("GET", "/api/v1/safety/compliance-records")]
    [InlineData("POST", "/api/v1/vision/events")]
    [InlineData("POST", "/api/v1/ai/plans")]
    [InlineData("GET", "/api/v1/shipments/00000000-0000-0000-0000-000000000001/documents")]
    public async Task Without_a_token_the_call_is_refused(string method, string path)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), path);
        if (method == "POST") request.Content = new StringContent("{}", System.Text.Encoding.UTF8, "application/json");
        var response = await factory.CreateClient().SendAsync(request);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
