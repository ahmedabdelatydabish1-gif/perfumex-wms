using Microsoft.EntityFrameworkCore;
using PerfumexWms.Infrastructure.Persistence;
using Xunit;

namespace PerfumexWms.Application.Tests.Persistence;

public class AppDbContextTests
{
    private const string TestConnectionString =
        "Server=localhost;Database=PerfumexWms_Test;Trusted_Connection=True;TrustServerCertificate=True";

    [Fact]
    public void Context_is_configured_for_sql_server_without_connecting()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>().UseSqlServer(TestConnectionString).Options;

        using var context = new AppDbContext(options, new PerfumexWms.Infrastructure.Identity.SystemCurrentUser());

        Assert.Equal("Microsoft.EntityFrameworkCore.SqlServer", context.Database.ProviderName);
    }

    [Fact]
    public void Initial_migration_is_part_of_the_infrastructure_assembly()
    {
        var migrationTypes = typeof(AppDbContext).Assembly.GetTypes()
            .Where(t => t.Name == "InitialCreate")
            .ToList();

        Assert.Single(migrationTypes);
    }
}
