namespace PerfumexWms.Application.Exceptions;

/// <summary>Base for errors the user can act on. The API maps each one to a ProblemDetails response.</summary>
public class AppException : Exception
{
    public AppException(string code, string messageKey, int statusCode, IReadOnlyList<FieldError>? errors = null)
        : base(messageKey)
    {
        Code = code;
        MessageKey = messageKey;
        StatusCode = statusCode;
        Errors = errors ?? [];
    }

    public string Code { get; }
    public string ErrorCode => Code;

    /// <summary>Localization key of the message shown to the user.</summary>
    public string MessageKey { get; }

    public int StatusCode { get; }

    public IReadOnlyList<FieldError> Errors { get; }
}

public sealed class ValidationAppException(IEnumerable<FieldError> errors)
    : AppException("validation_failed", Localization.MessageKeys.ValidationFailed, 400, errors.ToList());

public sealed class ScopeForbiddenException()
    : AppException("scope_forbidden", Localization.MessageKeys.ScopeForbidden, 403);

/// <summary>Thrown when the caller lacks the permission a lookup or action requires.</summary>
public sealed class PermissionDeniedException()
    : AppException("permission_denied", Localization.MessageKeys.PermissionDenied, 403);

public sealed class NotFoundException(string entityName, object? key)
    : AppException("not_found", Localization.MessageKeys.NotFound, 404)
{
    public string EntityName { get; } = entityName;

    public object? Key { get; } = key;
}

/// <summary>Thrown when a row changed since it was loaded (optimistic concurrency).</summary>
public sealed class ConcurrencyConflictException()
    : AppException("concurrency_conflict", Localization.MessageKeys.ConcurrencyConflict, 409)
{
    /// <summary>Entity types whose rows conflicted, kept for logs. Empty when unknown.</summary>
    public IReadOnlyList<string> ConflictingEntities { get; init; } = [];
}
