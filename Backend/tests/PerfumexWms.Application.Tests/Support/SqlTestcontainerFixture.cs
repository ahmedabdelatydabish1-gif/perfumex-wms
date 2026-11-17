using DotNet.Testcontainers.Builders;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Infrastructure.Persistence;
using Testcontainers.MsSql;
using Xunit;

namespace PerfumexWms.Application.Tests.Support;

/// <summary>
/// P0-22: Shared SQL Server Testcontainer fixture for real integration testing.
/// </summary>
public class SqlTestcontainerFixture : IAsyncLifetime
{
    private readonly MsSqlContainer _container = new MsSqlBuilder()
        .WithImage("mcr.microsoft.com/mssql/server:2022-latest")
        .WithPassword("StrongPassword123!")
        .Build();

    public string ConnectionString => _container.GetConnectionString();

    public async Task InitializeAsync()
    {
        // Setup container lifecycle
        await Task.CompletedTask;
    }

    public async Task DisposeAsync()
    {
        await _container.DisposeAsync().AsTask();
    }

    public AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(ConnectionString)
            .Options;

        return new AppDbContext(options, new FixedCurrentUser("test-system"));
    }
}
