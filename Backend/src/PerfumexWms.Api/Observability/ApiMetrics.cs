namespace PerfumexWms.Api.Observability;

/// <summary>Counts requests and responses since the API started. Thread-safe; read it through Snapshot().</summary>
public sealed class ApiMetrics
{
    private readonly DateTimeOffset _startedAtUtc = DateTimeOffset.UtcNow;
    private long _requests;
    private long _successResponses;
    private long _clientErrorResponses;
    private long _serverErrorResponses;
    private long _totalDurationTicks;

    public void Record(int statusCode, TimeSpan duration)
    {
        Interlocked.Increment(ref _requests);
        Interlocked.Add(ref _totalDurationTicks, duration.Ticks);

        if (statusCode >= 500)
        {
            Interlocked.Increment(ref _serverErrorResponses);
        }
        else if (statusCode >= 400)
        {
            Interlocked.Increment(ref _clientErrorResponses);
        }
        else
        {
            Interlocked.Increment(ref _successResponses);
        }
    }

    public MetricsSnapshot Snapshot()
    {
        var requests = Interlocked.Read(ref _requests);
        var totalTicks = Interlocked.Read(ref _totalDurationTicks);

        return new MetricsSnapshot(
            UptimeSeconds: Math.Round((DateTimeOffset.UtcNow - _startedAtUtc).TotalSeconds, 1),
            RequestsTotal: requests,
            ResponsesSuccess: Interlocked.Read(ref _successResponses),
            ResponsesClientError: Interlocked.Read(ref _clientErrorResponses),
            ResponsesServerError: Interlocked.Read(ref _serverErrorResponses),
            AverageDurationMs: requests == 0 ? 0 : Math.Round(TimeSpan.FromTicks(totalTicks / requests).TotalMilliseconds, 2));
    }
}

public sealed record MetricsSnapshot(
    double UptimeSeconds,
    long RequestsTotal,
    long ResponsesSuccess,
    long ResponsesClientError,
    long ResponsesServerError,
    double AverageDurationMs);
