using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PerfumexWms.Api.Tests.Support;
using Xunit;

namespace PerfumexWms.Api.Tests;

public class HealthAndMetricsTests : IClassFixture<TestApiFactory>
{
    private readonly HttpClient _client;

    public HealthAndMetricsTests(TestApiFactory factory) => _client = factory.CreateClient();

    [Fact]
    public async Task Health_reports_healthy_with_the_database_check()
    {
        var response = await _client.GetAsync("/health");
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", body.GetProperty("status").GetString());
        Assert.Contains(body.GetProperty("checks").EnumerateArray(), check => check.GetProperty("name").GetString() == "database");
    }

    [Fact]
    public async Task Liveness_probe_returns_healthy_without_running_checks()
    {
        var response = await _client.GetAsync("/health/live");
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(0, body.GetProperty("checks").GetArrayLength());
    }

    [Fact]
    public async Task Metrics_count_every_request()
    {
        var before = await ReadRequestsTotalAsync();

        await _client.GetAsync("/api/v1/system/info");
        await _client.GetAsync("/api/v1/test-errors/not-found");
        var after = await ReadRequestsTotalAsync();

        Assert.True(after >= before + 2);
    }

    private async Task<long> ReadRequestsTotalAsync()
    {
        var body = await (await _client.GetAsync("/metrics")).Content.ReadFromJsonAsync<JsonElement>();
        return body.GetProperty("requestsTotal").GetInt64();
    }
}
