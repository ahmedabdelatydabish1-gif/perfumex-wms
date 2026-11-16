namespace PerfumexWms.Application.Idempotency;

/// <summary>Stored outcome of an idempotent request. ResponseStatus is null while the first attempt is still running.</summary>
public sealed record IdempotencyEntry(string RequestHash, int? ResponseStatus, string? ContentType, string? ResponseBody);

/// <summary>Remembers the responses of sensitive POST requests so a retried request gets the same answer instead of running twice.</summary>
public interface IIdempotencyStore
{
    Task<IdempotencyEntry?> FindAsync(string scope, CancellationToken cancellationToken = default);

    /// <summary>Reserves the scope. Returns false when another request already reserved it.</summary>
    Task<bool> TryStartAsync(string scope, string requestHash, DateTime expiresAtUtc, CancellationToken cancellationToken = default);

    Task CompleteAsync(string scope, int status, string? contentType, string? body, CancellationToken cancellationToken = default);

    /// <summary>Releases a reservation so the client can retry after a failure.</summary>
    Task AbandonAsync(string scope, CancellationToken cancellationToken = default);
}
