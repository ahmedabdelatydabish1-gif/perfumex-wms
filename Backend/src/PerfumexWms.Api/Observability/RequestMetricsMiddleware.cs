using System.Diagnostics;

namespace PerfumexWms.Api.Observability;

public sealed class RequestMetricsMiddleware(RequestDelegate next, ApiMetrics metrics)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var started = Stopwatch.GetTimestamp();
        var statusCode = StatusCodes.Status500InternalServerError;
        try
        {
            await next(context);
            statusCode = context.Response.StatusCode;
        }
        finally
        {
            metrics.Record(statusCode, Stopwatch.GetElapsedTime(started));
        }
    }
}
