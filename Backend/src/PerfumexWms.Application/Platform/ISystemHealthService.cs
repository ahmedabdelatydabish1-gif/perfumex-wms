namespace PerfumexWms.Application.Platform;

public interface ISystemHealthService
{
    Task<SystemHealthOverviewDto> CheckHealthAsync(CancellationToken ct = default);
    Task<BackupOverviewDto> GetBackupOverviewAsync(CancellationToken ct = default);
}
