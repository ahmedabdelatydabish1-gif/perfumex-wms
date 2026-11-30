using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Ai;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Jobs;

/// <summary>
/// Runs the morning brief once a day per warehouse at AiFeatures:MorningBriefHourUtc (default 3 = 07:00 UAE) (tasks20 T203, F62).
/// The brief only makes a Brief card: it notifies, it never acts. Off unless AiFeatures:MorningBriefEnabled is true.
/// </summary>
public sealed class MorningBriefJob(IServiceScopeFactory scopes, IConfiguration configuration, ILogger<MorningBriefJob> logger) : BackgroundService
{
    private DateOnly? _lastRun;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!configuration.GetValue("AiFeatures:MorningBriefEnabled", false)) return;
        var hour = configuration.GetValue("AiFeatures:MorningBriefHourUtc", 3);
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(10));
        do
        {
            var now = DateTime.UtcNow;
            if (now.Hour != hour || _lastRun == DateOnly.FromDateTime(now)) continue;
            _lastRun = DateOnly.FromDateTime(now);
            try
            {
                using var scope = scopes.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var jobs = scope.ServiceProvider.GetRequiredService<IAiJobService>();
                foreach (var warehouseId in await db.Warehouses.AsNoTracking().Select(w => w.Id).ToListAsync(stoppingToken))
                {
                    var result = await jobs.RunAsync("morning-brief", new RunAiJobRequest(warehouseId), stoppingToken);
                    logger.LogInformation("Morning brief for {Warehouse}: {Created} card(s).", warehouseId, result.Created);
                }
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                logger.LogError(exception, "The morning brief failed; it runs again tomorrow.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
