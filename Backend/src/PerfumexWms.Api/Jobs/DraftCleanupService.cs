using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Jobs;

/// <summary>Permanently removes soft-deleted drafts and drafts untouched for 30 days. Runs every six hours.</summary>
public sealed class DraftCleanupService(IServiceScopeFactory scopes, ILogger<DraftCleanupService> logger) : BackgroundService
{
    public static readonly TimeSpan Retention = TimeSpan.FromDays(30);

    public static readonly TimeSpan Interval = TimeSpan.FromHours(6);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        do
        {
            try
            {
                await CleanAsync(stoppingToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                logger.LogError(exception, "Draft cleanup failed; it will retry at the next interval.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task CleanAsync(CancellationToken cancellationToken)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var cutoff = DateTime.UtcNow - Retention;

        var removed = await db.EntityDrafts
            .IgnoreQueryFilters()
            .Where(draft => draft.IsDeleted || (draft.UpdatedAt ?? draft.CreatedAt) < cutoff)
            .ExecuteDeleteAsync(cancellationToken);

        if (removed > 0)
        {
            logger.LogInformation("Removed {Count} stale drafts.", removed);
        }
    }
}
