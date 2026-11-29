using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using PerfumexWms.Domain.Common;

namespace PerfumexWms.Api.Tests.Support;

/// <summary>
/// SQL Server generates RowVersion; the in-memory provider does not and refuses the insert. This fills it for new rows in the
/// API tests (the application tests use TestDbContext for the same reason).
/// </summary>
public sealed class InMemoryRowVersion : SaveChangesInterceptor
{
    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        Fill(eventData.Context);
        return result;
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        Fill(eventData.Context);
        return ValueTask.FromResult(result);
    }

    private static void Fill(DbContext? context)
    {
        if (context is null) return;
        foreach (var entry in context.ChangeTracker.Entries<BaseEntity>().Where(e => e.State is EntityState.Added or EntityState.Modified))
            entry.Property(nameof(BaseEntity.RowVersion)).CurrentValue = Guid.NewGuid().ToByteArray();
    }
}
