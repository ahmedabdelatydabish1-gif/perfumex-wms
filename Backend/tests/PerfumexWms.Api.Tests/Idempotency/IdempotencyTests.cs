using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PerfumexWms.Api.Tests.Support;
using Xunit;

namespace PerfumexWms.Api.Tests.Idempotency;

public class IdempotencyTests : IClassFixture<TestApiFactory>
{
    private const string Url = "/api/v1/test-idempotent/orders";
    private readonly HttpClient _client;

    public IdempotencyTests(TestApiFactory factory) => _client = factory.CreateClient();

    private async Task<HttpResponseMessage> PostAsync(string key, string name)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, Url)
        {
            Content = JsonContent.Create(new { name }),
        };
        request.Headers.Add("Idempotency-Key", key);
        return await _client.SendAsync(request);
    }

    [Fact]
    public async Task Retry_with_the_same_key_and_body_returns_the_stored_response()
    {
        var key = Guid.NewGuid().ToString("N");

        var first = await PostAsync(key, "Oud");
        var firstBody = await first.Content.ReadFromJsonAsync<JsonElement>();
        var second = await PostAsync(key, "Oud");
        var secondBody = await second.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        Assert.Equal(HttpStatusCode.Created, second.StatusCode);
        Assert.Equal(firstBody.GetProperty("id").GetInt32(), secondBody.GetProperty("id").GetInt32());
        Assert.True(second.Headers.Contains("Idempotent-Replayed"));
        Assert.False(first.Headers.Contains("Idempotent-Replayed"));
    }

    [Fact]
    public async Task Different_keys_create_different_orders()
    {
        var first = await (await PostAsync(Guid.NewGuid().ToString("N"), "Oud")).Content.ReadFromJsonAsync<JsonElement>();
        var second = await (await PostAsync(Guid.NewGuid().ToString("N"), "Oud")).Content.ReadFromJsonAsync<JsonElement>();

        Assert.NotEqual(first.GetProperty("id").GetInt32(), second.GetProperty("id").GetInt32());
    }

    [Fact]
    public async Task Reusing_a_key_for_a_different_body_is_rejected()
    {
        var key = Guid.NewGuid().ToString("N");
        await PostAsync(key, "Oud");

        var response = await PostAsync(key, "Rose");
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal((HttpStatusCode)422, response.StatusCode);
        Assert.Equal("idempotency_key_reused", problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Missing_key_is_rejected_for_an_idempotent_action()
    {
        var response = await _client.PostAsJsonAsync(Url, new { name = "Oud" });
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("idempotency_key_required", problem.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Invalid_key_format_is_rejected()
    {
        var response = await PostAsync("bad key with spaces", "Oud");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
