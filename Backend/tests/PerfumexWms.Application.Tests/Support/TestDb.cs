using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Domain.Common;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Application.Tests.Support;

public sealed class FixedCurrentUser(string userId) : ICurrentUser
{
    public string UserId { get; } = userId;
}

public sealed class TestItem : BaseEntity
{
    public string Code { get; set; } = string.Empty;

    public string Name { get; set; } = string.Empty;
}

public sealed class TestDbContext(DbContextOptions<AppDbContext> options, ICurrentUser currentUser)
    : AppDbContext(options, currentUser)
{
    public DbSet<TestItem> TestItems { get; set; } = null!;

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // The in-memory provider does not generate row versions (SQL Server does). In the test model RowVersion is
        // optional and not a concurrency token; TestItem uses a concurrency token on Name instead.
        foreach (var entityType in modelBuilder.Model.GetEntityTypes().Where(e => typeof(BaseEntity).IsAssignableFrom(e.ClrType)).ToList())
        {
            modelBuilder.Entity(entityType.ClrType).Property(nameof(BaseEntity.RowVersion))
                .IsRequired(false)
                .IsConcurrencyToken(false)
                .ValueGeneratedNever();
        }

        modelBuilder.Entity<TestItem>().Property(x => x.Name).IsConcurrencyToken();
    }
}

public static class TestDb
{
    public static DbContextOptions<AppDbContext> CreateOptions() =>
        new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
}
