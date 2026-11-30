using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using PerfumexWms.Application.Reports;

namespace PerfumexWms.Api.Jobs;

/// <summary>Sends due scheduled reports every 15 minutes (tasks20 T150).</summary>
public sealed class ReportScheduleJob(IServiceScopeFactory scopes, ILogger<ReportScheduleJob> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(15));
        do
        {
            try
            {
                using var scope = scopes.CreateScope();
                var sent = await scope.ServiceProvider.GetRequiredService<IReportScheduleService>().SendDueAsync(DateTime.UtcNow, stoppingToken);
                if (sent > 0) logger.LogInformation("Sent {Count} scheduled report notifications.", sent);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                logger.LogError(exception, "Scheduled reports failed; retrying at the next interval.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
