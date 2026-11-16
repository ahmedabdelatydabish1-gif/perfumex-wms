using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Idempotency;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Api.Idempotency;

/// <summary>
/// Runs an action at most once per Idempotency-Key. A retry with the same key and body gets the stored response;
/// the same key with a different body is rejected; a retry while the first attempt is still running gets 409.
/// Only successful (2xx) responses are stored, so a failed request can be retried with the same key.
/// </summary>
public sealed class IdempotencyFilter(IIdempotencyStore store, ICurrentUser currentUser) : IAsyncActionFilter
{
    public const string HeaderName = "Idempotency-Key";
    public const string ReplayedHeaderName = "Idempotent-Replayed";
    private static readonly TimeSpan Retention = TimeSpan.FromHours(24);
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var httpContext = context.HttpContext;
        var key = httpContext.Request.Headers[HeaderName].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(key))
        {
            throw new AppException("idempotency_key_required", MessageKeys.IdempotencyKeyRequired, 400);
        }

        if (key.Length > 100 || !key.All(c => char.IsLetterOrDigit(c) || c is '-' or '_'))
        {
            throw new AppException("idempotency_key_invalid", MessageKeys.IdempotencyKeyInvalid, 400);
        }

        var scope = $"{currentUser.UserId}|{httpContext.Request.Method}|{httpContext.Request.Path}|{key}";
        var requestHash = Hash(JsonSerializer.Serialize(context.ActionArguments, JsonOptions));
        var cancellationToken = httpContext.RequestAborted;

        var existing = await store.FindAsync(scope, cancellationToken);
        if (existing is not null)
        {
            if (existing.RequestHash != requestHash)
            {
                throw new AppException("idempotency_key_reused", MessageKeys.IdempotencyKeyReused, 422);
            }

            if (existing.ResponseStatus is null)
            {
                throw new AppException("idempotency_in_progress", MessageKeys.IdempotencyInProgress, 409);
            }

            httpContext.Response.Headers[ReplayedHeaderName] = "true";
            context.Result = new ContentResult
            {
                StatusCode = existing.ResponseStatus,
                ContentType = existing.ContentType,
                Content = existing.ResponseBody,
            };
            return;
        }

        if (!await store.TryStartAsync(scope, requestHash, DateTime.UtcNow.Add(Retention), cancellationToken))
        {
            throw new AppException("idempotency_in_progress", MessageKeys.IdempotencyInProgress, 409);
        }

        ActionExecutedContext executed;
        try
        {
            executed = await next();
        }
        catch
        {
            await store.AbandonAsync(scope, cancellationToken);
            throw;
        }

        if (executed.Exception is not null && !executed.ExceptionHandled)
        {
            await store.AbandonAsync(scope, cancellationToken);
            return;
        }

        var snapshot = Snapshot(executed.Result);
        if (snapshot is { Status: >= 200 and < 300 } stored)
        {
            await store.CompleteAsync(scope, stored.Status, stored.ContentType, stored.Body, cancellationToken);
        }
        else
        {
            await store.AbandonAsync(scope, cancellationToken);
        }
    }

    private static StoredResponse? Snapshot(IActionResult? result) => result switch
    {
        ObjectResult objectResult => new StoredResponse(
            objectResult.StatusCode ?? StatusCodes.Status200OK,
            "application/json; charset=utf-8",
            objectResult.Value is null ? null : JsonSerializer.Serialize(objectResult.Value, JsonOptions)),
        ContentResult contentResult => new StoredResponse(
            contentResult.StatusCode ?? StatusCodes.Status200OK,
            contentResult.ContentType,
            contentResult.Content),
        StatusCodeResult statusCodeResult => new StoredResponse(statusCodeResult.StatusCode, null, null),
        _ => null,
    };

    private sealed record StoredResponse(int Status, string? ContentType, string? Body);

    private static string Hash(string value) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
