using System.Text.Json;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Localization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Api.Middleware;

/// <summary>
/// Turns every exception into an RFC 7807 ProblemDetails response with a stable error code,
/// the localized message, a fix hint and, for validation errors, the field path.
/// </summary>
public sealed class ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (Exception exception)
        {
            if (context.Response.HasStarted)
            {
                throw;
            }

            await WriteProblemAsync(context, exception);
        }
    }

    private async Task WriteProblemAsync(HttpContext context, Exception exception)
    {
        var culture = ResolveCulture(context);
        var problem = BuildProblem(context, exception, culture, out var status);

        if (status >= StatusCodes.Status500InternalServerError)
        {
            logger.LogError(exception, "Unhandled error while processing {Method} {Path}", context.Request.Method, context.Request.Path);
        }
        else
        {
            logger.LogInformation("Request rejected with {ErrorCode}: {Method} {Path}",
                problem.Extensions["code"], context.Request.Method, context.Request.Path);
        }

        context.Response.Clear();
        context.Response.Headers[CorrelationIdMiddleware.HeaderName] = context.TraceIdentifier;
        context.Response.StatusCode = status;
        await context.Response.WriteAsJsonAsync(problem, (JsonSerializerOptions?)null, "application/problem+json");
    }

    private static ProblemDetails BuildProblem(HttpContext context, Exception exception, string culture, out int status)
    {
        if (exception is AppException appException)
        {
            status = appException.StatusCode;
            var problem = new ProblemDetails
            {
                Type = $"https://perfumex.local/problems/{appException.Code}",
                Title = Messages.Get(appException.MessageKey, culture),
                Status = status,
                Detail = Messages.Get(appException.MessageKey, culture),
                Instance = context.Request.Path,
            };

            problem.Extensions["code"] = appException.Code;
            problem.Extensions["traceId"] = context.TraceIdentifier;
            problem.Extensions["hint"] = Messages.GetHint(appException.MessageKey, culture);
            problem.Extensions["errors"] = appException.Errors.Select(error => new
            {
                field = error.Field,
                code = error.Code,
                message = Messages.Get(error.MessageKey, culture),
                hint = Messages.GetHint(error.MessageKey, culture),
            }).ToList();
            return problem;
        }

        status = StatusCodes.Status500InternalServerError;
        var unexpected = new ProblemDetails
        {
            Type = "https://perfumex.local/problems/unexpected",
            Title = Messages.Get(MessageKeys.Unexpected, culture),
            Status = status,
            Detail = Messages.Get(MessageKeys.Unexpected, culture),
            Instance = context.Request.Path,
        };
        unexpected.Extensions["code"] = "unexpected";
        unexpected.Extensions["traceId"] = context.TraceIdentifier;
        unexpected.Extensions["hint"] = Messages.GetHint(MessageKeys.Unexpected, culture);
        return unexpected;
    }

    private static string ResolveCulture(HttpContext context) =>
        context.Features.Get<IRequestCultureFeature>()?.RequestCulture.UICulture.Name ?? "en";
}
