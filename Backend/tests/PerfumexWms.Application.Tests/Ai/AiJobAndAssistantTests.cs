using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Ai;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Application.Tests.Ai;

/// <summary>tasks20 T096, T102 (the job endpoint) and T105, T106 (the assistant on the user's own AI token, with the number guard).</summary>
public class AiJobAndAssistantTests
{
    /// <summary>Records what the backend sends to the ai-service and answers with a fixed JSON.</summary>
    private sealed class CapturingClient(string answerJson) : IAiServiceClient
    {
        public string? Path { get; private set; }
        public JsonElement Body { get; private set; }
        public string? Token { get; private set; }
        public string Mode => "real";
        public Task<bool> IsHealthyAsync(CancellationToken ct = default) => Task.FromResult(true);

        public Task<JsonElement> PostAsync(string path, object body, string? userToken, CancellationToken ct = default)
        {
            Path = path;
            Body = JsonSerializer.SerializeToElement(body, new JsonSerializerOptions(JsonSerializerDefaults.Web));
            Token = userToken;
            return Task.FromResult(JsonDocument.Parse(answerJson).RootElement);
        }
    }

    private static readonly ClaimsPrincipal Caller = new(new ClaimsIdentity(
    [
        new Claim("sub", Guid.NewGuid().ToString()), new Claim("sid", Guid.NewGuid().ToString()), new Claim("permission", "Inventory.View"),
        new Claim(JwtRegisteredClaimNames.Exp, DateTimeOffset.UtcNow.AddMinutes(15).ToUnixTimeSeconds().ToString()),
    ], "Bearer"));

    private static AiAssistantService Assistant(IAiServiceClient client)
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var tokens = new TokenService(db, Options.Create(new JwtOptions { SigningKey = "test-signing-key-with-at-least-32-bytes!!" }));
        return new AiAssistantService(client, tokens, Options.Create(new AiFeaturesOptions()), NullLogger<AiAssistantService>.Instance);
    }

    private const string BackedAnswer = """
        { "mode": "real", "answer": "PF-ARM-001 has 108 units available.",
          "facts": [ { "key": "stock.available", "value": 108, "unit": "unit", "tool": "stock.available" } ],
          "citations": [ { "tool": "stock.available", "asOf": "2026-11-29T10:00:00Z", "label": "Stock" } ],
          "toolCalls": [ { "tool": "item.search", "outcome": "Ok" }, { "tool": "stock.available", "outcome": "Ok" } ], "cardIds": [] }
        """;

    [Fact]
    public async Task The_assistant_calls_the_ai_service_with_the_callers_own_short_lived_AI_token()
    {
        var client = new CapturingClient(BackedAnswer);
        var result = await Assistant(client).AskAsync(new AskAiAssistantRequest("How much PF-ARM-001 is available?", "en", null,
            JsonSerializer.SerializeToElement(new { warehouseId = Guid.NewGuid() })), Caller);

        Assert.Equal("/agent/ask", client.Path);
        var token = new JwtSecurityTokenHandler().ReadJwtToken(client.Token);
        Assert.Contains(token.Claims, c => c.Type == TokenService.AiDelegatedClaim && c.Value == "true");
        Assert.Equal(Caller.FindFirst("sub")!.Value, token.Subject);
        Assert.True(token.ValidTo <= DateTime.UtcNow.AddMinutes(10).AddSeconds(5));
        Assert.Equal("en", client.Body.GetProperty("locale").GetString());
        Assert.True(client.Body.GetProperty("context").TryGetProperty("warehouseId", out _));

        Assert.Equal("PF-ARM-001 has 108 units available.", result.Answer);
        Assert.Single(result.Facts);
        Assert.Equal(["item.search", "stock.available"], result.ToolCalls.Select(t => t.Tool).ToList());
        Assert.Equal("stock.available", Assert.Single(result.Citations).Tool);
    }

    [Fact]
    public async Task An_answer_that_states_a_number_no_tool_returned_is_refused()
    {
        var client = new CapturingClient(BackedAnswer.Replace("108 units", "999 units"));
        var error = await Assert.ThrowsAsync<AppException>(() => Assistant(client).AskAsync(new AskAiAssistantRequest("How much?", "en"), Caller));
        Assert.Equal("invalid-contract", error.Code);
        Assert.Contains("999", error.Errors.Single().MessageKey);
    }

    [Theory]
    [InlineData("", "en")]
    [InlineData("Hello", "fr")]
    public async Task The_question_is_checked_before_anything_is_sent(string message, string locale)
    {
        var client = new CapturingClient(BackedAnswer);
        await Assert.ThrowsAsync<AppException>(() => Assistant(client).AskAsync(new AskAiAssistantRequest(message, locale), Caller));
        Assert.Null(client.Path);
    }

    [Fact]
    public async Task The_mock_answers_in_the_callers_language_and_states_no_numbers()
    {
        var arabic = await Assistant(new MockAiServiceClient()).AskAsync(new AskAiAssistantRequest("كم المخزون؟", "ar"), Caller);
        var english = await Assistant(new MockAiServiceClient()).AskAsync(new AskAiAssistantRequest("How much stock?", "en"), Caller);
        Assert.Equal("mock", arabic.Mode);
        Assert.StartsWith("وضع المحاكاة", arabic.Answer);
        Assert.StartsWith("Mock mode", english.Answer);
        Assert.Empty(english.Facts);
    }

    private static async Task<(AiJobService Jobs, CapturingClient Client, Guid WarehouseId)> JobsAsync(string answerJson)
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var warehouse = new Warehouse(Guid.NewGuid(), Guid.NewGuid(), "WH-1", "Main", "Distribution");
        db.Add(warehouse);
        await db.SaveChangesAsync();
        var client = new CapturingClient(answerJson);
        return (new AiJobService(db, client, Options.Create(new AiFeaturesOptions())), client, warehouse.Id);
    }

    [Fact]
    public async Task A_job_run_is_passed_to_the_ai_service_for_the_warehouse_and_its_counts_come_back()
    {
        var cardId = Guid.NewGuid();
        var (jobs, client, warehouseId) = await JobsAsync($$"""{ "mode": "real", "cardIds": ["{{cardId}}"], "created": 1, "existing": 2, "skipped": 1, "notes": ["one need has an open task"] }""");

        var run = await jobs.RunAsync("replenishment-scan", new RunAiJobRequest(warehouseId));

        Assert.Equal("/jobs/replenishment-scan", client.Path);
        Assert.Equal(warehouseId, client.Body.GetProperty("warehouseId").GetGuid());
        Assert.Null(client.Token); // jobs run as svc-ai, never on a person's token
        Assert.Equal([cardId], run.CardIds);
        Assert.Equal((1, 2, 1), (run.Created, run.Existing, run.Skipped));
        Assert.Equal("one need has an open task", Assert.Single(run.Notes));
    }

    [Theory]
    [InlineData("delete-everything", true, 404)]
    [InlineData("expiry-scan", true, 422)] // a known job that is not built yet
    [InlineData("morning-brief", false, 422)] // no warehouse
    public async Task Unknown_unbuilt_or_incomplete_job_runs_are_refused(string name, bool withWarehouse, int status)
    {
        var (jobs, client, warehouseId) = await JobsAsync("{}");
        var error = await Assert.ThrowsAsync<AppException>(() => jobs.RunAsync(name, new RunAiJobRequest(withWarehouse ? warehouseId : null)));
        Assert.Equal(status, error.StatusCode);
        Assert.Null(client.Path);
    }

    [Fact]
    public async Task A_warehouse_the_caller_cannot_see_is_not_found()
    {
        var (jobs, client, _) = await JobsAsync("{}");
        var error = await Assert.ThrowsAsync<AppException>(() => jobs.RunAsync("morning-brief", new RunAiJobRequest(Guid.NewGuid())));
        Assert.Equal(404, error.StatusCode);
        Assert.Null(client.Path);
    }
}
