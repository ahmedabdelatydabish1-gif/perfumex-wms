using System.Net;
using System.Text.Json;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Infrastructure.Ai;

namespace PerfumexWms.Application.Tests.Ai;

/// <summary>tasks20 T048 and T049: the ai-service client sends X-Service-Key and maps failures to the AI problem types; the mock answers locally.</summary>
public class AiServiceClientTests
{
    private sealed class FakeHandler(Func<HttpRequestMessage, Task<HttpResponseMessage>> answer) : HttpMessageHandler
    {
        public HttpRequestMessage? Last { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Last = request;
            return answer(request);
        }
    }

    private static HttpAiServiceClient Client(FakeHandler handler, string? key = "service-key") =>
        new(new HttpClient(handler), Options.Create(new AiFeaturesOptions { Provider = "real", ServiceUrl = "http://ai-service:8000", ServiceKey = key }), NullLogger<HttpAiServiceClient>.Instance);

    [Fact]
    public async Task It_sends_the_service_key_and_the_users_token_to_the_ai_service()
    {
        var handler = new FakeHandler(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent("""{ "mode": "real", "answer": "ok" }""") }));

        var answer = await Client(handler).PostAsync("/agent/ask", new { message = "hi" }, "user-ai-token");

        Assert.Equal("ok", answer.GetProperty("answer").GetString());
        Assert.Equal("http://ai-service:8000/agent/ask", handler.Last!.RequestUri!.ToString());
        Assert.Equal("service-key", handler.Last.Headers.GetValues("X-Service-Key").Single());
        Assert.Equal("Bearer user-ai-token", handler.Last.Headers.Authorization!.ToString());
    }

    [Fact]
    public async Task A_refused_connection_is_ai_unavailable()
    {
        var handler = new FakeHandler(_ => throw new HttpRequestException("connection refused"));
        var error = await Assert.ThrowsAsync<AppException>(() => Client(handler).PostAsync("/jobs/morning-brief", new { }, null));
        Assert.Equal("ai-unavailable", error.Code);
        Assert.Equal(503, error.StatusCode);
    }

    [Fact]
    public async Task A_slow_answer_is_ai_timeout()
    {
        var handler = new FakeHandler(_ => throw new TaskCanceledException("timed out"));
        var error = await Assert.ThrowsAsync<AppException>(() => Client(handler).PostAsync("/plan/carton", new { }, null));
        Assert.Equal("ai-timeout", error.Code);
        Assert.Equal(504, error.StatusCode);
    }

    [Fact]
    public async Task An_error_answer_is_ai_unavailable_and_a_missing_key_never_calls_out()
    {
        var failing = new FakeHandler(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.InternalServerError)));
        Assert.Equal("ai-unavailable", (await Assert.ThrowsAsync<AppException>(() => Client(failing).PostAsync("/agent/ask", new { }, null))).Code);

        var untouched = new FakeHandler(_ => throw new InvalidOperationException("must not be called"));
        Assert.Equal("ai-unavailable", (await Assert.ThrowsAsync<AppException>(() => Client(untouched, key: null).PostAsync("/agent/ask", new { }, null))).Code);
        Assert.Null(untouched.Last);
    }

    [Theory]
    [InlineData("/agent/ask", "answer")]
    [InlineData("/extract/asn", "draft")]
    [InlineData("/plan/carton", "violations")]
    [InlineData("/vision/process", "events")]
    [InlineData("/jobs/morning-brief", "cardIds")]
    public async Task The_mock_answers_locally_marked_mock(string path, string property)
    {
        var answer = await new MockAiServiceClient().PostAsync(path, new { }, null);
        Assert.Equal("mock", answer.GetProperty("mode").GetString());
        Assert.True(answer.TryGetProperty(property, out _));
        Assert.True(await new MockAiServiceClient().IsHealthyAsync());
    }
}
