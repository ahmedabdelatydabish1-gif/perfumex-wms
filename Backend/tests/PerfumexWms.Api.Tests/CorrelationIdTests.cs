using PerfumexWms.Api.Middleware;
using PerfumexWms.Api.Tests.Support;
using Xunit;

namespace PerfumexWms.Api.Tests;

public class CorrelationIdTests : IClassFixture<TestApiFactory>
{
    private readonly HttpClient _client;

    public CorrelationIdTests(TestApiFactory factory) => _client = factory.CreateClient();

    [Fact]
    public async Task Creates_a_correlation_id_when_the_request_has_none()
    {
        var response = await _client.GetAsync("/api/v1/test-errors/not-found");

        Assert.True(response.Headers.TryGetValues(CorrelationIdMiddleware.HeaderName, out var values));
        Assert.False(string.IsNullOrWhiteSpace(values!.Single()));
    }

    [Fact]
    public async Task Echoes_the_correlation_id_sent_by_the_client_and_uses_it_as_trace_id()
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/test-errors/not-found");
        request.Headers.Add(CorrelationIdMiddleware.HeaderName, "abc-123");

        var response = await _client.SendAsync(request);
        var body = await response.Content.ReadAsStringAsync();

        Assert.Equal("abc-123", response.Headers.GetValues(CorrelationIdMiddleware.HeaderName).Single());
        Assert.Contains("\"traceId\":\"abc-123\"", body);
    }

    [Fact]
    public async Task Replaces_an_unsafe_correlation_id()
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/test-errors/not-found");
        request.Headers.Add(CorrelationIdMiddleware.HeaderName, "bad value<script>");

        var response = await _client.SendAsync(request);

        Assert.NotEqual("bad value<script>", response.Headers.GetValues(CorrelationIdMiddleware.HeaderName).Single());
    }
}
