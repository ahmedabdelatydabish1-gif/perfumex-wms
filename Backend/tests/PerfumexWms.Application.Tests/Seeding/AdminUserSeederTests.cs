using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using PerfumexWms.Domain.Identity;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;
using PerfumexWms.Infrastructure.Seeding;

namespace PerfumexWms.Application.Tests.Seeding;

/// <summary>tasks20 T009 to T011: the admin password comes from configuration and an existing hash is never overwritten.</summary>
public class AdminUserSeederTests
{
    private const string ConfiguredPassword = "Configured-Initial-Pass-2026";

    private static AppDbContext NewContext() =>
        new(new DbContextOptionsBuilder<AppDbContext>()
                .UseInMemoryDatabase($"admin-seeder-{Guid.NewGuid()}")
                .AddInterceptors(new RowVersionInterceptor())
                .Options,
            new SystemCurrentUser());

    /// <summary>SQL Server generates rowversion values; the in-memory provider does not, so the test fills them in.</summary>
    private sealed class RowVersionInterceptor : Microsoft.EntityFrameworkCore.Diagnostics.SaveChangesInterceptor
    {
        public override ValueTask<Microsoft.EntityFrameworkCore.Diagnostics.InterceptionResult<int>> SavingChangesAsync(
            Microsoft.EntityFrameworkCore.Diagnostics.DbContextEventData eventData,
            Microsoft.EntityFrameworkCore.Diagnostics.InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            foreach (var entry in eventData.Context!.ChangeTracker.Entries())
            {
                var rowVersion = entry.Metadata.FindProperty("RowVersion");
                if (rowVersion is not null && entry.Property("RowVersion").CurrentValue is null)
                {
                    entry.Property("RowVersion").CurrentValue = Guid.NewGuid().ToByteArray()[..8];
                }
            }
            return base.SavingChangesAsync(eventData, result, cancellationToken);
        }
    }

    private static PasswordSecurityService NewPasswordService() =>
        new(Options.Create(new PasswordSecurityOptions { Iterations = 100_000 }));

    private static AdminUserSeeder NewSeeder(PasswordSecurityService passwords, string environment, string? password)
    {
        var settings = new Dictionary<string, string?>();
        if (password is not null) settings["Seeding:AdminInitialPassword"] = password;
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings).Build();
        return new AdminUserSeeder(passwords, configuration, new FakeHostEnvironment(environment), NullLogger<AdminUserSeeder>.Instance);
    }

    [Fact]
    public async Task New_admin_gets_the_configured_password()
    {
        using var context = NewContext();
        var passwords = NewPasswordService();

        await NewSeeder(passwords, Environments.Production, ConfiguredPassword).SeedAsync(context, CancellationToken.None);

        var admin = await context.Users.IgnoreQueryFilters().SingleAsync(u => u.UserName == "admin");
        Assert.True(passwords.Verify(admin.PasswordHash!, ConfiguredPassword));
        Assert.False(passwords.Verify(admin.PasswordHash!, "Admin@123456!"));
    }

    [Fact]
    public async Task Production_without_the_setting_fails_instead_of_using_a_default()
    {
        using var context = NewContext();

        var error = await Assert.ThrowsAsync<InvalidOperationException>(() =>
            NewSeeder(NewPasswordService(), Environments.Production, password: null).SeedAsync(context, CancellationToken.None));

        Assert.Contains("Seeding:AdminInitialPassword", error.Message);
        Assert.False(await context.Users.IgnoreQueryFilters().AnyAsync(u => u.UserName == "admin"));
    }

    [Fact]
    public async Task Too_short_password_is_refused()
    {
        using var context = NewContext();

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            NewSeeder(NewPasswordService(), Environments.Development, "short").SeedAsync(context, CancellationToken.None));
    }

    [Fact]
    public async Task Existing_admin_password_is_never_overwritten()
    {
        using var context = NewContext();
        var passwords = NewPasswordService();
        var admin = new User("admin", "admin@perfumex.com", "System Administrator", isActive: true);
        admin.SetPasswordHash(passwords.Hash("Changed-By-The-Admin-2026"), DateTime.UtcNow);
        context.Users.Add(admin);
        await context.SaveChangesAsync();

        await NewSeeder(passwords, Environments.Production, ConfiguredPassword).SeedAsync(context, CancellationToken.None);

        var stored = await context.Users.IgnoreQueryFilters().SingleAsync(u => u.UserName == "admin");
        Assert.True(passwords.Verify(stored.PasswordHash!, "Changed-By-The-Admin-2026"));
        Assert.False(passwords.Verify(stored.PasswordHash!, ConfiguredPassword));
    }

    [Fact]
    public async Task Development_without_the_setting_uses_a_random_password_not_the_old_constant()
    {
        using var context = NewContext();
        var passwords = NewPasswordService();

        await NewSeeder(passwords, Environments.Development, password: null).SeedAsync(context, CancellationToken.None);

        var admin = await context.Users.IgnoreQueryFilters().SingleAsync(u => u.UserName == "admin");
        Assert.False(string.IsNullOrEmpty(admin.PasswordHash));
        Assert.False(passwords.Verify(admin.PasswordHash!, "Admin@123456!"));
    }

    private sealed class FakeHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "PerfumexWms.Tests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
