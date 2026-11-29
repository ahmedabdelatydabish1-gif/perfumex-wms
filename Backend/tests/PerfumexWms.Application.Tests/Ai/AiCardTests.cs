using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Ai;
using PerfumexWms.Infrastructure.Ai;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Seeding;

namespace PerfumexWms.Application.Tests.Ai;

/// <summary>tasks20 T055 to T060: cards, the dedupe key, the number guard, decisions, the handler registry and the policy.</summary>
public class AiCardTests
{
    private static readonly Guid CompanyId = Guid.NewGuid();
    private static readonly ClaimsPrincipal Person = new(new ClaimsIdentity([new Claim("sub", Guid.NewGuid().ToString())], "Bearer"));

    private sealed class FakeCompany : IActiveCompanyResolver
    {
        public Task<Guid> ResolveAsync(CancellationToken cancellationToken = default) => Task.FromResult(CompanyId);
    }

    /// <summary>Grants the listed permissions only.</summary>
    private sealed class FakeAuthorization(params string[] granted) : IAuthorizationService
    {
        public Task<AuthorizationResult> AuthorizeAsync(ClaimsPrincipal user, object? resource, IEnumerable<IAuthorizationRequirement> requirements) =>
            Task.FromResult(AuthorizationResult.Failed());

        public Task<AuthorizationResult> AuthorizeAsync(ClaimsPrincipal user, object? resource, string policyName) =>
            Task.FromResult(granted.Contains(policyName.Replace("Permission:", string.Empty)) ? AuthorizationResult.Success() : AuthorizationResult.Failed());
    }

    /// <summary>A handler that records what it executed.</summary>
    private sealed class RecordingHandler(string actionType = "replenish.move") : IAiActionHandler
    {
        public List<string> Executed { get; } = [];
        public string ActionType => actionType;
        public string Permission => "Replenishment.Execute";

        public Task<IReadOnlyList<string>> ValidateAsync(JsonElement parameters, CancellationToken ct) =>
            Task.FromResult<IReadOnlyList<string>>(parameters.TryGetProperty("quantity", out var q) && q.GetDecimal() > 0 ? [] : ["'quantity' must be more than zero."]);

        public Task<string> ExecuteAsync(JsonElement parameters, CancellationToken ct)
        {
            Executed.Add(parameters.GetRawText());
            return Task.FromResult("moved");
        }
    }

    private static async Task<(TestDbContext Db, AiCardService Cards, RecordingHandler Handler)> SetupAsync(params string[] granted)
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        foreach (var (actionType, level) in AiSeeder.DefaultPolicy)
            db.AiPolicies.Add(new AiPolicy(actionType, level, level == AiAuthorityLevels.HumanOnly));
        await db.SaveChangesAsync();
        var handler = new RecordingHandler();
        var registry = new AiActionHandlerRegistry([handler]);
        var cards = new AiCardService(db, new SystemCurrentUser(), new FakeCompany(), new AiPolicyService(db, registry), registry,
            new FakeAuthorization(granted.Length == 0 ? ["Replenishment.Execute", AiPermissions.CardsDecide] : granted), Options.Create(new AiFeaturesOptions()));
        return (db, cards, handler);
    }

    private static CreateAiCardRequest ReplenishCard(string dedupe = "replenish:item-1:A-03", string signalEn = "A-03 holds 82 units; open orders need 120.", string? actionType = "replenish.move") => new(
        "Decision",
        new AiTextDto("تجديد منطقة الالتقاط", "Pick-face replenishment"),
        new AiTextDto("A-03 فيها 82 وحدة", signalEn),
        new AiTextDto("الاحتياطي يكفي", "Reserve R-12 holds batch B-2291."),
        [new AiFactDto("pickFace.qty", JsonDocument.Parse("82").RootElement, "unit", "stock.available"), new AiFactDto("openOrders.qty", JsonDocument.Parse("120").RootElement, "unit", "order.search")],
        actionType is null ? null : new AiProposedActionDto(actionType, JsonDocument.Parse("""{ "itemId": "11111111-1111-1111-1111-111111111111", "quantity": 120 }""").RootElement, ["quantity"]),
        new AiEntityRefDto("Item", Guid.NewGuid()),
        new AiPreparedByDto("Agent", "replenishment"),
        dedupe,
        DateTime.UtcNow.AddHours(4));

    [Fact]
    public async Task A_card_is_created_open_with_the_level_from_the_policy()
    {
        var (db, cards, _) = await SetupAsync();
        using var _db = db;
        var result = await cards.CreateAsync(ReplenishCard());
        Assert.True(result.Created);
        Assert.Equal("Open", result.Card.Status);
        Assert.Equal("Approve", result.Card.Level);
        Assert.Equal(2, result.Card.Facts.Count);
    }

    [Fact]
    public async Task The_same_dedupe_key_never_creates_a_second_open_card()
    {
        var (db, cards, _) = await SetupAsync();
        using var _db = db;
        var first = await cards.CreateAsync(ReplenishCard());
        var second = await cards.CreateAsync(ReplenishCard());
        Assert.False(second.Created);
        Assert.Equal(first.Card.Id, second.Card.Id);
        Assert.Equal(1, await db.AiCards.CountAsync());
    }

    [Fact]
    public async Task A_number_in_the_text_that_is_not_in_the_facts_is_refused()
    {
        var (db, cards, _) = await SetupAsync();
        using var _db = db;
        var error = await Assert.ThrowsAsync<AppException>(() => cards.CreateAsync(ReplenishCard(signalEn: "A-03 holds 82 units; open orders need 150.")));
        Assert.Equal("invalid-contract", error.Code);
        Assert.Contains("150", error.Errors.Single().MessageKey);
        Assert.Equal(0, await db.AiCards.CountAsync());
    }

    [Fact]
    public async Task An_action_type_without_a_handler_is_refused_unless_it_is_human_only()
    {
        var (db, cards, _) = await SetupAsync();
        using var _db = db;
        var error = await Assert.ThrowsAsync<AppException>(() => cards.CreateAsync(ReplenishCard(actionType: "order.hold")));
        Assert.Equal("invalid-contract", error.Code);

        var evidence = await cards.CreateAsync(ReplenishCard(dedupe: "qr:1", actionType: "quality.release"));
        Assert.Equal("HumanOnly", evidence.Card.Level);
    }

    [Fact]
    public async Task Reject_records_the_decision_and_the_person_and_runs_nothing()
    {
        var (db, cards, handler) = await SetupAsync();
        using var _db = db;
        var card = (await cards.CreateAsync(ReplenishCard())).Card;
        var decided = await cards.DecideAsync(card.Id, new DecideAiCardRequest("Reject", "Reserve is needed for the export order."), Person);
        Assert.Equal("Rejected", decided.Status);
        Assert.Equal("Reject", decided.Decision!.Outcome);
        Assert.Equal("Reserve is needed for the export order.", decided.Decision.Note);
        Assert.Empty(handler.Executed);
    }

    [Fact]
    public async Task A_rejected_proposal_is_not_proposed_again_under_the_same_key()
    {
        // tasks20 T099, T100: the agents put the date in the key, so a proposal a person turned down is not repeated that day.
        var (db, cards, _) = await SetupAsync();
        using var _db = db;
        var first = (await cards.CreateAsync(ReplenishCard("replenish:item-9:A-03:2026-11-29"))).Card;
        await cards.DecideAsync(first.Id, new DecideAiCardRequest("Reject", "Not today."), Person);

        var again = await cards.CreateAsync(ReplenishCard("replenish:item-9:A-03:2026-11-29"));
        Assert.False(again.Created);
        Assert.Equal(first.Id, again.Card.Id);
        Assert.Equal("Rejected", again.Card.Status);
        Assert.Equal(1, await db.AiCards.CountAsync());
    }

    [Fact]
    public async Task The_decision_carries_the_name_of_the_person_who_decided()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        using var _db = db;
        foreach (var (actionType, level) in AiSeeder.DefaultPolicy)
            db.AiPolicies.Add(new AiPolicy(actionType, level, level == AiAuthorityLevels.HumanOnly));
        var manager = new PerfumexWms.Domain.Identity.User("sara.manager", "sara@test.local", "Sara Manager", isActive: true);
        db.Users.Add(manager);
        await db.SaveChangesAsync();
        var registry = new AiActionHandlerRegistry([new RecordingHandler()]);
        var cards = new AiCardService(db, new FixedCurrentUser(manager.Id.ToString()), new FakeCompany(), new AiPolicyService(db, registry), registry,
            new FakeAuthorization(AiPermissions.CardsDecide), Options.Create(new AiFeaturesOptions()));

        var card = (await cards.CreateAsync(ReplenishCard())).Card;
        var decided = await cards.DecideAsync(card.Id, new DecideAiCardRequest("Dismiss"), Person);
        Assert.Equal("Dismissed", decided.Status);
        Assert.Equal(manager.Id.ToString(), decided.Decision!.DecidedBy);
        Assert.Equal("Sara Manager", decided.Decision.DecidedByName);
        Assert.Equal("Sara Manager", (await cards.ListAsync(new AiCardFilter(), Person)).Items.Single().Decision!.DecidedByName);
    }

    [Fact]
    public async Task Approve_executes_through_the_handler_once()
    {
        var (db, cards, handler) = await SetupAsync();
        using var _db = db;
        var card = (await cards.CreateAsync(ReplenishCard())).Card;
        var decided = await cards.DecideAsync(card.Id, new DecideAiCardRequest("Approve"), Person);
        Assert.Equal("Executed", decided.Status);
        Assert.Single(handler.Executed);
        await Assert.ThrowsAsync<AppException>(() => cards.DecideAsync(card.Id, new DecideAiCardRequest("Approve"), Person));
        Assert.Single(handler.Executed);
    }

    [Fact]
    public async Task Modify_may_change_only_the_editable_parameters()
    {
        var (db, cards, handler) = await SetupAsync();
        using var _db = db;
        var card = (await cards.CreateAsync(ReplenishCard())).Card;

        var wrong = await Assert.ThrowsAsync<AppException>(() =>
            cards.DecideAsync(card.Id, new DecideAiCardRequest("Modify", null, JsonDocument.Parse("""{ "itemId": "22222222-2222-2222-2222-222222222222" }""").RootElement), Person));
        Assert.Equal("invalid-contract", wrong.Code);

        var decided = await cards.DecideAsync(card.Id, new DecideAiCardRequest("Modify", null, JsonDocument.Parse("""{ "quantity": 100 }""").RootElement), Person);
        Assert.Equal("Executed", decided.Status);
        Assert.Contains("\"quantity\":100", handler.Executed.Single());
    }

    [Fact]
    public async Task The_backend_validates_again_before_executing()
    {
        var (db, cards, handler) = await SetupAsync();
        using var _db = db;
        var card = (await cards.CreateAsync(ReplenishCard())).Card;
        var error = await Assert.ThrowsAsync<AppException>(() =>
            cards.DecideAsync(card.Id, new DecideAiCardRequest("Modify", null, JsonDocument.Parse("""{ "quantity": 0 }""").RootElement), Person));
        Assert.Equal("invalid-contract", error.Code);
        Assert.Empty(handler.Executed);
        Assert.Equal("Open", (await cards.GetAsync(card.Id, Person)).Status);
    }

    [Fact]
    public async Task Approving_needs_the_permission_of_the_action_too()
    {
        var (db, cards, handler) = await SetupAsync(AiPermissions.CardsDecide);
        using var _db = db;
        var card = (await cards.CreateAsync(ReplenishCard())).Card;
        var error = await Assert.ThrowsAsync<AppException>(() => cards.DecideAsync(card.Id, new DecideAiCardRequest("Approve"), Person));
        Assert.Equal("permission-denied", error.Code);
        Assert.Empty(handler.Executed);
    }

    [Fact]
    public async Task A_human_only_card_cannot_be_approved_only_dismissed_or_resolved()
    {
        var (db, cards, _) = await SetupAsync();
        using var _db = db;
        var card = (await cards.CreateAsync(ReplenishCard(dedupe: "qr:2", actionType: "quality.release"))).Card;
        var error = await Assert.ThrowsAsync<AppException>(() => cards.DecideAsync(card.Id, new DecideAiCardRequest("Approve"), Person));
        Assert.Equal("human-only", error.Code);
        Assert.Equal("Resolved", (await cards.DecideAsync(card.Id, new DecideAiCardRequest("Resolve", "Released by QC in the normal screen."), Person)).Status);
    }

    [Fact]
    public async Task An_expired_card_is_stale()
    {
        var (db, cards, _) = await SetupAsync();
        using var _db = db;
        var card = (await cards.CreateAsync(ReplenishCard())).Card;
        var stored = await db.AiCards.SingleAsync();
        typeof(AiCard).GetProperty(nameof(AiCard.ExpiresAt))!.SetValue(stored, DateTime.UtcNow.AddMinutes(-1));
        await db.SaveChangesAsync();

        var error = await Assert.ThrowsAsync<AppException>(() => cards.DecideAsync(card.Id, new DecideAiCardRequest("Reject"), Person));
        Assert.Equal("stale-card", error.Code);
        Assert.Equal("Expired", (await db.AiCards.SingleAsync()).Status);
    }

    [Fact]
    public async Task The_policy_keeps_human_only_locked_and_auto_for_notifications_and_drafts_only()
    {
        var (db, _, _) = await SetupAsync();
        using var _db = db;
        var policy = new AiPolicyService(db, new AiActionHandlerRegistry([]));

        var locked = await Assert.ThrowsAsync<AppException>(() => policy.UpdateAsync(new UpdateAiPolicyRequest([new AiPolicyLevelChange("quality.release", "Approve")])));
        Assert.Equal("human-only", locked.Code);
        var auto = await Assert.ThrowsAsync<AppException>(() => policy.UpdateAsync(new UpdateAiPolicyRequest([new AiPolicyLevelChange("replenish.move", "Auto")])));
        Assert.Equal("invalid-contract", auto.Code);

        var updated = await policy.UpdateAsync(new UpdateAiPolicyRequest([new AiPolicyLevelChange("replenish.move", "Confirm"), new AiPolicyLevelChange("offer.draft", "Auto")]));
        Assert.Equal("Confirm", updated.Single(p => p.ActionType == "replenish.move").Level);
        Assert.Equal("Auto", updated.Single(p => p.ActionType == "offer.draft").Level);
        Assert.Equal(6, updated.Count(p => p.IsLocked && p.Level == "HumanOnly"));
    }
}
