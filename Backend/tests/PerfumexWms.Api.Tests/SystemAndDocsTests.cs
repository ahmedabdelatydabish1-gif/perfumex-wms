using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using PerfumexWms.Api.Tests.Support;
using Swashbuckle.AspNetCore.Swagger;
using Xunit;

namespace PerfumexWms.Api.Tests;

public class SystemAndDocsTests : IClassFixture<TestApiFactory>
{
    private readonly HttpClient _client;
    private readonly TestApiFactory _factory;

    public SystemAndDocsTests(TestApiFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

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
        var swaggerProvider = _factory.Services.GetRequiredService<ISwaggerProvider>();
        var doc = swaggerProvider.GetSwagger("v1");
        Assert.NotNull(doc);

        var response = await _client.GetAsync("/swagger/v1/swagger.json");
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("/api/v1/system/info", body);
    }
}
