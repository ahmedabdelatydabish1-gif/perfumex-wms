using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PerfumexWms.Api.Tests.Support;
using Xunit;

namespace PerfumexWms.Api.Tests;

public class ModelValidationTests : IClassFixture<TestApiFactory>
{
    private readonly HttpClient _client;

    public ModelValidationTests(TestApiFactory factory) => _client = factory.CreateClient();

    [Fact]
    public async Task Missing_required_body_field_returns_the_standard_validation_error()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/test-errors/body", new { });
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("validation_failed", problem.GetProperty("code").GetString());
        var error = problem.GetProperty("errors")[0];
        Assert.Equal("name", error.GetProperty("field").GetString());
        Assert.Equal("validation.invalid_value", error.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Valid_body_is_accepted()
    {
        var response = await _client.PostAsJsonAsync("/api/v1/test-errors/body", new { name = "Oud" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
