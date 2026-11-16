using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PerfumexWms.Api.Tests.Support;
using Xunit;

namespace PerfumexWms.Api.Tests;

public class ExceptionHandlingTests : IClassFixture<TestApiFactory>
{
    private readonly HttpClient _client;

    public ExceptionHandlingTests(TestApiFactory factory) => _client = factory.CreateClient();

    [Fact]
    public async Task Not_found_returns_problem_details_with_code_and_hint()
    {
        var response = await _client.GetAsync("/api/v1/test-errors/not-found");
        var problem = await ReadProblemAsync(response);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("not_found", problem.GetProperty("code").GetString());
        Assert.Equal("The requested record was not found.", problem.GetProperty("detail").GetString());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("hint").GetString()));
    }

    [Fact]
    public async Task Accept_language_arabic_returns_the_arabic_message()
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/test-errors/not-found");
        request.Headers.Add("Accept-Language", "ar");

        var problem = await ReadProblemAsync(await _client.SendAsync(request));

        Assert.Equal("لم يتم العثور على السجل المطلوب.", problem.GetProperty("detail").GetString());
    }

    [Fact]
    public async Task Validation_error_lists_the_field_path_and_how_to_fix_it()
    {
        var response = await _client.GetAsync("/api/v1/test-errors/validation");
        var problem = await ReadProblemAsync(response);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var error = problem.GetProperty("errors")[0];
        Assert.Equal("name", error.GetProperty("field").GetString());
        Assert.Equal("validation.required", error.GetProperty("code").GetString());
        Assert.Equal("This field is required.", error.GetProperty("message").GetString());
        Assert.Equal("Enter a value in this field.", error.GetProperty("hint").GetString());
    }

    [Fact]
    public async Task Concurrency_conflict_returns_409_with_reload_hint()
    {
        var response = await _client.GetAsync("/api/v1/test-errors/concurrency");
        var problem = await ReadProblemAsync(response);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("concurrency_conflict", problem.GetProperty("code").GetString());
        Assert.Contains("Reload", problem.GetProperty("hint").GetString());
    }

    [Fact]
    public async Task Unexpected_error_returns_500_without_leaking_internal_details()
    {
        var response = await _client.GetAsync("/api/v1/test-errors/unexpected");
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.DoesNotContain("secret internal detail", body);
        var problem = JsonDocument.Parse(body).RootElement;
        Assert.Equal("unexpected", problem.GetProperty("code").GetString());
    }

    private static async Task<JsonElement> ReadProblemAsync(HttpResponseMessage response)
    {
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        return json;
    }
}
