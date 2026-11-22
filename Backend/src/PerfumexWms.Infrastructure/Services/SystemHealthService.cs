using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Platform;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class SystemHealthService(AppDbContext db) : ISystemHealthService
{
    public async Task<SystemHealthOverviewDto> CheckHealthAsync(CancellationToken ct = default)
    {
        var stopwatch = System.Diagnostics.Stopwatch.StartNew();
        var databaseConnected = false;
        try
        {
            databaseConnected = await db.Database.CanConnectAsync(ct);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch
        {
            databaseConnected = false;
        }
        stopwatch.Stop();

        var component = new ComponentHealthDto(
            "SQL Server Database",
            databaseConnected ? "Healthy" : "Unhealthy",
            stopwatch.ElapsedMilliseconds,
            databaseConnected ? "Database connection check succeeded." : "Database connection check failed.");

        return new SystemHealthOverviewDto(
            databaseConnected ? "Operational" : "Unhealthy",
            DateTime.UtcNow,
            new[] { component });
    }

    public async Task<BackupOverviewDto> GetBackupOverviewAsync(CancellationToken ct = default)
    {
        var policyRows = await db.BackupPolicies.AsNoTracking()
            .OrderBy(policy => policy.BackupType)
            .ToListAsync(ct);
        var policies = policyRows.Select(policy => new BackupPolicySummaryDto(
            policy.Id,
            policy.BackupType,
            policy.Frequency,
            policy.RetentionDays,
            policy.IsEncrypted,
            !string.IsNullOrWhiteSpace(policy.DestinationPath)))
            .ToList();

        var recent = await db.BackupExecutionLogs.AsNoTracking()
            .OrderByDescending(execution => execution.StartedAt)
            .Take(10)
            .Select(execution => new BackupExecutionSummaryDto(
                execution.Id,
                execution.BackupType,
                execution.StartedAt,
                execution.CompletedAt,
                execution.SizeBytes,
                execution.Status,
                execution.VerificationResult))
            .ToListAsync(ct);

        return new BackupOverviewDto(
            policies.Count,
            recent.Count(execution => execution.Status.Equals("Success", StringComparison.OrdinalIgnoreCase)),
            recent.FirstOrDefault(),
            policies,
            recent);
    }
}
