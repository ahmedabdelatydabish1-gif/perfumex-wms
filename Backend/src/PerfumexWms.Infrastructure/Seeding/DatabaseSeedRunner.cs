using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using PerfumexWms.Domain.Common;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Seeding;

/// <summary>Adds reference or demo data to the database. Each seeder must be safe to run again.</summary>
public interface ISeeder
{
    /// <summary>Lower numbers run first, so parents are seeded before the rows that reference them.</summary>
    int Order { get; }

    Task SeedAsync(AppDbContext context, CancellationToken cancellationToken);
}

/// <summary>Base class for seeders. Use AddIfMissingAsync so a second run adds nothing new.</summary>
public abstract class IdempotentSeeder : ISeeder
{
    public virtual int Order => 100;

    public abstract Task SeedAsync(AppDbContext context, CancellationToken cancellationToken);

    /// <summary>Adds the entity only when no existing row matches. Returns true when it was added.</summary>
    protected static async Task<bool> AddIfMissingAsync<T>(
        AppDbContext context,
        Expression<Func<T, bool>> exists,
        T entity,
        CancellationToken cancellationToken) where T : BaseEntity
    {
        var set = context.Set<T>();
        if (await set.AnyAsync(exists, cancellationToken))
        {
            return false;
        }

        set.Add(entity);
        await context.SaveChangesAsync(cancellationToken);
        return true;
    }
}

/// <summary>Applies pending migrations, then runs every registered seeder in order.</summary>
public sealed class DatabaseSeedRunner(
    AppDbContext context,
    IEnumerable<ISeeder> seeders,
    ILogger<DatabaseSeedRunner> logger)
{
    public async Task RunAsync(CancellationToken cancellationToken = default)
    {
        // Ensure database exists and migrations are applied first.
        // If the database does not exist yet, MigrateAsync creates it before any connection is opened directly to it.
        await context.Database.MigrateAsync(cancellationToken);
        await context.Database.OpenConnectionAsync(cancellationToken);

        var lockAcquired = false;
        context.AllowSystemScopeBypass = true;
        try
        {
            // Multiple API instances can start at once. Serialize database seeding across processes
            // so idempotency checks and RowVersion updates cannot race one another.
            await context.Database.ExecuteSqlInterpolatedAsync($"""
                DECLARE @result int;
                EXEC @result = sys.sp_getapplock
                    @Resource = {"PerfumexWms:DatabaseSeedRunner"},
                    @LockMode = {"Exclusive"},
                    @LockOwner = {"Session"},
                    @LockTimeout = {60000};
                IF @result < 0 THROW 51000, 'Could not acquire the database seeding lock.', 1;
                """, cancellationToken);
            lockAcquired = true;

            foreach (var seeder in seeders.OrderBy(seeder => seeder.Order))
            {
                logger.LogInformation("Running seeder {Seeder}", seeder.GetType().Name);
                await seeder.SeedAsync(context, cancellationToken);
            }
        }
        finally
        {
            context.AllowSystemScopeBypass = false;
            try
            {
                if (lockAcquired)
                {
                    await context.Database.ExecuteSqlInterpolatedAsync($"""
                        EXEC sys.sp_releaseapplock
                            @Resource = {"PerfumexWms:DatabaseSeedRunner"},
                            @LockOwner = {"Session"};
                        """);
                }
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Failed to release the database seeding lock; the connection close will release it.");
            }
            finally
            {
                await context.Database.CloseConnectionAsync();
            }
        }
    }
}

public static class SeedingServiceCollectionExtensions
{
    public static IServiceCollection AddDatabaseSeeding(this IServiceCollection services)
    {
        services.AddScoped<DatabaseSeedRunner>();
        return services;
    }

    public static IServiceCollection AddSeeder<TSeeder>(this IServiceCollection services) where TSeeder : class, ISeeder
    {
        services.AddScoped<ISeeder, TSeeder>();
        return services;
    }
}
