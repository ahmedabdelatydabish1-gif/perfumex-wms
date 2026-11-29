using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Ai;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Seeding;

namespace PerfumexWms.Application.Tests.Ai;

/// <summary>The number guard (T058), permission matching for the three-part AI codes, and the AI seeder (T045, T046, T052).</summary>
public class AiGuardAndSeedTests
{
    private static JsonElement J(string json) => JsonDocument.Parse(json).RootElement;

    [Theory]
    [InlineData("A-03 holds 82 units; open orders need 120.", true)]
    [InlineData("A-03 holds 82 units; open orders need 150.", false)]
    [InlineData("Reserve R-12 holds batch B-2291 with 14 months left.", false)]
    [InlineData("Oud Royal 100 ml is short.", true)]
    [InlineData("المنطقة A-03 فيها ٨٢ وحدة", true)]
    [InlineData("المنطقة A-03 فيها ٩٠ وحدة", false)]
    [InlineData("Fill rate is 82%.", true)]
    [InlineData("Due 2026-11-27.", true)]
    [InlineData("Due 2026-11-28.", false)]
    [InlineData("1,200 units in total.", true)]
    public void Every_number_in_the_text_must_come_from_the_facts(string text, bool backed)
    {
        var facts = new[] { J("82"), J("120"), J("\"Oud Royal 100 ml\""), J("\"2026-11-27\""), J("1200") };
        Assert.Equal(backed, AiNumberGuard.UnbackedNumbers([text], facts).Count == 0);
    }

    [Theory]
    [InlineData("Inbound.View", "Inbound.GRN.View", true)]
    [InlineData("Receiving.View", "Inbound.GRN.View", true)]
    [InlineData("Inbound.*", "Inbound.Appointments.Schedule", true)]
    [InlineData("Ai.Cards.View", "Ai.Cards.View", true)]
    [InlineData("Ai.Cards.View", "Ai.Policy.View", false)]
    [InlineData("Ai.Cards.Create", "Ai.Assistant.Use", false)]
    [InlineData("Ai.Cards.*", "Ai.Cards.Decide", true)]
    [InlineData("Ai.Cards.*", "Ai.Policy.Manage", false)]
    [InlineData("Vision.Events.View", "Vision.Events.Write", false)]
    [InlineData("Inventory.View", "Inventory.Create", false)]
    public void Permission_matching_respects_the_module_of_three_part_codes(string granted, string required, bool allowed) =>
        Assert.Equal(allowed, CachedPermissionAuthorizer.MatchesPermission(granted, required));

    private static AiSeeder Seeder(string? secret) =>
        new(new PasswordSecurityService(Options.Create(new PasswordSecurityOptions { Iterations = 100_000 })),
            Options.Create(new AiFeaturesOptions { ServiceAccountSecret = secret }), NullLogger<AiSeeder>.Instance);

    private static async Task<TestDbContext> SeededAsync(string? secret)
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        await new PermissionCatalogSeeder().SeedAsync(db, CancellationToken.None);
        await new DefaultRoleSeeder().SeedAsync(db, CancellationToken.None);
        await Seeder(secret).SeedAsync(db, CancellationToken.None);
        await Seeder(secret).SeedAsync(db, CancellationToken.None); // idempotent
        return db;
    }

    [Fact]
    public async Task The_nine_codes_exist_once_with_their_module()
    {
        using var db = await SeededAsync(secret: null);
        foreach (var (code, _) in AiPermissions.All)
        {
            var permission = await db.Permissions.SingleAsync(p => p.Code == code);
            Assert.Equal(AiPermissions.ModuleOf(code), permission.Module);
        }
    }

    [Fact]
    public async Task The_service_account_is_read_only_plus_cards_and_vision_events_and_never_a_system_admin()
    {
        using var db = await SeededAsync(secret: null);
        var account = await db.Users.Include(u => u.Roles).ThenInclude(r => r.Role).ThenInclude(r => r.Permissions).ThenInclude(p => p.Permission)
            .SingleAsync(u => u.UserName == AiSeeder.ServiceAccountUserName);
        var role = Assert.Single(account.Roles).Role;
        Assert.Equal(AiSeeder.ServiceRoleCode, role.Code);
        var codes = role.Permissions.Select(p => p.Permission.Code).ToHashSet();
        Assert.Contains(AiPermissions.CardsCreate, codes);
        Assert.Contains(AiPermissions.VisionEventsWrite, codes);
        Assert.Contains("Inventory.View", codes);
        Assert.DoesNotContain(AiPermissions.CardsDecide, codes);
        Assert.DoesNotContain(AiPermissions.PolicyManage, codes);
        Assert.DoesNotContain("User.View", codes);
        Assert.DoesNotContain("Audit.View", codes);
        Assert.All(codes.Where(c => c is not AiPermissions.CardsCreate and not AiPermissions.VisionEventsWrite), c => Assert.EndsWith(".View", c));
        Assert.Null(account.PasswordHash); // no secret configured: it cannot sign in
    }

    [Fact]
    public async Task With_a_secret_the_service_account_can_sign_in_and_is_not_asked_to_change_it()
    {
        using var db = await SeededAsync(secret: "Svc-Ai-Secret-For-Tests-2026!");
        var account = await db.Users.SingleAsync(u => u.UserName == AiSeeder.ServiceAccountUserName);
        Assert.NotNull(account.PasswordHash);
        Assert.False(account.MustChangePassword);
    }

    [Fact]
    public async Task Built_in_roles_get_their_AI_rights_and_policy_management_stays_with_admins()
    {
        using var db = await SeededAsync(secret: null);
        async Task<HashSet<string>> CodesOf(string role) => (await db.Roles.Include(r => r.Permissions).ThenInclude(p => p.Permission).SingleAsync(r => r.Code == role))
            .Permissions.Select(p => p.Permission.Code).ToHashSet();
        var manager = await CodesOf("WAREHOUSE_MANAGER");
        Assert.Contains(AiPermissions.CardsDecide, manager);
        Assert.DoesNotContain(AiPermissions.PolicyManage, manager);
        Assert.DoesNotContain(AiPermissions.CardsCreate, manager);
        Assert.Contains(AiPermissions.AssistantUse, await CodesOf("PICKER"));
        Assert.DoesNotContain(AiPermissions.CardsView, await CodesOf("PICKER"));
    }

    [Fact]
    public async Task Admin_roles_hold_every_AI_code_a_built_in_role_gets_so_they_can_still_grant_those_roles()
    {
        // UsersController and RolesController let a caller grant only the codes their own roles hold as rows. Before this grant an
        // admin got 403 when creating a PICKER (live run on PerfumexWms_Gate2, 29 Nov).
        using var db = await SeededAsync(secret: null);
        var roles = await db.Roles.Include(r => r.Permissions).ThenInclude(p => p.Permission).ToListAsync();
        HashSet<string> CodesOf(string role) => roles.Single(r => r.Code == role).Permissions.Select(p => p.Permission.Code).ToHashSet();
        var humanAiCodes = roles.Where(r => r.Code is not AiSeeder.ServiceRoleCode)
            .SelectMany(r => r.Permissions.Select(p => p.Permission.Code))
            .Where(code => AiPermissions.All.Any(p => p.Code == code)).ToHashSet();
        Assert.NotEmpty(humanAiCodes);
        foreach (var admin in new[] { "SYSTEM_ADMIN", "COMPANY_ADMIN" })
        {
            var codes = CodesOf(admin);
            Assert.Subset(codes, humanAiCodes);
            Assert.Contains(AiPermissions.PolicyManage, codes);
            Assert.DoesNotContain(AiPermissions.CardsCreate, codes);
            Assert.DoesNotContain(AiPermissions.VisionEventsWrite, codes);
        }
    }

    [Fact]
    public async Task The_default_policy_has_eleven_action_types_and_six_locked_human_only()
    {
        using var db = await SeededAsync(secret: null);
        var rows = await db.AiPolicies.ToListAsync();
        Assert.Equal(11, rows.Count);
        Assert.Equal(6, rows.Count(r => r.IsLocked && r.Level == "HumanOnly"));
        Assert.Equal("Auto", rows.Single(r => r.ActionType == "notify.send").Level);
    }
}
