using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Application.Tests.Identity;

/// <summary>tasks20 T012: a user flagged MustChangePassword (the seeded admin) sets a new password before getting a session.</summary>
public class RequiredPasswordChangeTests
{
    private const string Initial = "Initial-Admin-Pass-2026";

    private static readonly PasswordSecurityService Passwords = new(Options.Create(new PasswordSecurityOptions { Iterations = 100_000 }));

    private static async Task<(TestDbContext Db, User User)> UserAsync(bool mustChange)
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var user = new User("admin", "admin@perfumex.com", "System Administrator");
        user.SetPasswordHash(Passwords.Hash(Initial), DateTime.UtcNow);
        if (mustChange) user.RequirePasswordChange();
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return (db, user);
    }

    [Fact]
    public async Task A_valid_new_password_replaces_the_initial_one_and_clears_the_flag()
    {
        var (db, user) = await UserAsync(mustChange: true);
        using var _ = db;
        var service = new PasswordChangeService(db, Passwords);
        Assert.True(await service.IsRequiredAsync(user.Id));

        await service.ChangeRequiredAsync(user.Id, "Chosen-By-The-Admin-2026");

        var stored = await db.Users.IgnoreQueryFilters().SingleAsync(u => u.Id == user.Id);
        Assert.False(stored.MustChangePassword);
        Assert.True(Passwords.Verify(stored.PasswordHash, "Chosen-By-The-Admin-2026"));
        Assert.False(Passwords.Verify(stored.PasswordHash, Initial));
        Assert.False(await service.IsRequiredAsync(user.Id));
    }

    [Theory]
    [InlineData("short", "validation.password_policy")]
    [InlineData("alllowercase-no-digit!", "validation.password_policy")]
    [InlineData(Initial, "validation.password_reused")]
    [InlineData("", "validation.required")]
    public async Task A_weak_or_reused_password_is_refused_and_nothing_changes(string newPassword, string messageKey)
    {
        var (db, user) = await UserAsync(mustChange: true);
        using var _ = db;

        var error = await Assert.ThrowsAsync<AppException>(() => new PasswordChangeService(db, Passwords).ChangeRequiredAsync(user.Id, newPassword));

        Assert.Equal(400, error.StatusCode);
        var field = Assert.Single(error.Errors);
        Assert.Equal("newPassword", field.Field);
        Assert.Equal(messageKey, field.MessageKey);
        var stored = await db.Users.IgnoreQueryFilters().SingleAsync(u => u.Id == user.Id);
        Assert.True(stored.MustChangePassword);
        Assert.True(Passwords.Verify(stored.PasswordHash, Initial));
    }

    [Fact]
    public async Task A_user_who_does_not_need_a_change_is_refused_so_a_token_cannot_be_replayed()
    {
        var (db, user) = await UserAsync(mustChange: false);
        using var _ = db;

        var error = await Assert.ThrowsAsync<AppException>(() => new PasswordChangeService(db, Passwords).ChangeRequiredAsync(user.Id, "Another-Strong-Pass-2026"));

        Assert.Equal("password_change_not_required", error.Code);
        Assert.Equal(MessageKeys.PasswordChangeNotRequired, error.MessageKey);
        Assert.Equal(409, error.StatusCode);
    }

    /// <summary>
    /// Found in the live run: the password-change token carries no company scope, so the scope guard refused the save
    /// (403 scope_forbidden). These run as the caller, not as the system, so the guard is really applied.
    /// </summary>
    [Fact]
    public async Task The_caller_can_set_their_own_required_password_without_a_company_scope()
    {
        var options = TestDb.CreateOptions();
        var userId = await SeedAsync(options, mustChange: true);

        using (var db = new TestDbContext(options, new Caller(userId)))
        {
            await new PasswordChangeService(db, Passwords).ChangeRequiredAsync(userId, "Chosen-By-The-Admin-2026");
        }

        using var check = new TestDbContext(options, new SystemCurrentUser());
        var stored = await check.Users.IgnoreQueryFilters().SingleAsync(u => u.Id == userId);
        Assert.False(stored.MustChangePassword);
        Assert.True(Passwords.Verify(stored.PasswordHash, "Chosen-By-The-Admin-2026"));
    }

    [Fact]
    public async Task Another_caller_cannot_change_the_password_of_a_user_outside_their_companies()
    {
        var options = TestDb.CreateOptions();
        var userId = await SeedAsync(options, mustChange: true);

        using var db = new TestDbContext(options, new Caller(Guid.NewGuid()));
        var error = await Assert.ThrowsAsync<ScopeForbiddenException>(() => new PasswordChangeService(db, Passwords).ChangeRequiredAsync(userId, "Chosen-By-The-Admin-2026"));

        Assert.Equal(403, error.StatusCode);
    }

    [Fact]
    public async Task The_own_row_exception_covers_password_fields_only()
    {
        var options = TestDb.CreateOptions();
        var userId = await SeedAsync(options, mustChange: false);

        using var db = new TestDbContext(options, new Caller(userId));
        var user = await db.Users.IgnoreQueryFilters().SingleAsync(u => u.Id == userId);
        user.UpdateProfile("someone.else@perfumex.com", "Renamed", isActive: true);

        await Assert.ThrowsAsync<ScopeForbiddenException>(() => db.SaveChangesAsync());
    }

    private static async Task<Guid> SeedAsync(DbContextOptions<PerfumexWms.Infrastructure.Persistence.AppDbContext> options, bool mustChange)
    {
        using var db = new TestDbContext(options, new SystemCurrentUser());
        var user = new User("admin", "admin@perfumex.com", "System Administrator");
        user.SetPasswordHash(Passwords.Hash(Initial), DateTime.UtcNow);
        if (mustChange) user.RequirePasswordChange();
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return user.Id;
    }

    /// <summary>A signed-in caller with no company scope: what the password-change token gives.</summary>
    private sealed class Caller(Guid id) : PerfumexWms.Application.Abstractions.ICurrentUser
    {
        public string UserId => id.ToString("D");
    }

    [Fact]
    public void Every_new_message_has_an_english_and_an_arabic_text()
    {
        foreach (var key in new[] { MessageKeys.PasswordPolicy, MessageKeys.PasswordReused, MessageKeys.PasswordChangeNotRequired })
        {
            var en = Messages.Get(key, "en");
            var ar = Messages.Get(key, "ar");
            Assert.NotEqual(key, en);
            Assert.NotEqual(key, ar);
            Assert.NotEqual(en, ar);
        }
    }
}
