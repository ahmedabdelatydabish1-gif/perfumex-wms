namespace PerfumexWms.Application.Localization;

/// <summary>Keys of every user-facing message. Texts live in <see cref="Messages"/>.</summary>
public static class MessageKeys
{
    public const string ValidationFailed = "error.validation_failed";
    public const string NotFound = "error.not_found";
    public const string ScopeForbidden = "error.scope_forbidden";
    public const string ConcurrencyConflict = "error.concurrency_conflict";
    public const string Unexpected = "error.unexpected";

    public const string Required = "validation.required";
    public const string MaxLength = "validation.max_length";
    public const string PageNumber = "validation.page_number";
    public const string PageSize = "validation.page_size";
    public const string InvalidValue = "validation.invalid_value";
    public const string FilterFormat = "validation.filter_format";
    public const string SortFormat = "validation.sort_format";
    public const string UnknownField = "validation.unknown_field";
    public const string IdempotencyKeyRequired = "idempotency.key_required";
    public const string IdempotencyKeyInvalid = "idempotency.key_invalid";
    public const string IdempotencyKeyReused = "idempotency.key_reused";
    public const string IdempotencyInProgress = "idempotency.in_progress";
    public const string LookupNotFound = "lookup.not_found";
    public const string IdsLimit = "validation.ids_limit";
}
