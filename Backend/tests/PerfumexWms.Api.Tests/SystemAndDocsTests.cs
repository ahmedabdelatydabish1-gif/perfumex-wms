using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PerfumexWms.Api.Tests.Support;
using Xunit;

namespace PerfumexWms.Api.Tests;

public class SystemAndDocsTests : IClassFixture<TestApiFactory>
{
    private readonly HttpClient _client;

    public SystemAndDocsTests(TestApiFactory factory) => _client = factory.CreateClient();

    [Fact]
    public async Task System_info_is_served_under_the_versioned_api_route()
    {
        var response = await _client.GetAsync("/api/v1/system/info");
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("PERFUMEX WMS API", body.GetProperty("name").GetString());
        Assert.True(response.Headers.Contains("api-supported-versions"));
    }

    [Fact]
    public async Task Swagger_document_describes_the_versioned_endpoints()
    {
        var response = await _client.GetAsync("/swagger/v1/swagger.json");
        var body = await response.Content.ReadAsStringAsync();

        Assert.True(response.IsSuccessStatusCode, $"Status: {response.StatusCode}, Body: {body}");
        Assert.Contains("/api/v1/system/info", body);
    }
}
