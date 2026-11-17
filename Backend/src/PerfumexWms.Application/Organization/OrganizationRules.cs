using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.Organization;

/// <summary>Input checks shared by the organization endpoints. Each failure names the field and the message key.</summary>
public static class OrganizationRules
{
    public const int MaxPageSize = 100;

    public static AppException Invalid(string field, string messageKey) =>
        new("validation_failed", MessageKeys.ValidationFailed, 400, [new FieldError(field, messageKey, messageKey)]);

    public static string RequiredText(string? value, string field, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) throw Invalid(field, MessageKeys.Required);
        var trimmed = value.Trim();
        if (trimmed.Length > maxLength) throw Invalid(field, MessageKeys.MaxLength);
        return trimmed;
    }

    /// <summary>Optional text: blank becomes null, and a value longer than the limit is refused.</summary>
    public static string? OptionalText(string? value, string field, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        if (trimmed.Length > maxLength) throw Invalid(field, MessageKeys.MaxLength);
        return trimmed;
    }

    public static string Code(string? value, string field)
    {
        var code = RequiredText(value, field, 50).ToUpperInvariant();
        return code;
    }

    public static (int Page, int PageSize) Paging(int? page, int? pageSize)
    {
        var number = Math.Max(1, page ?? 1);
        var size = Math.Clamp(pageSize ?? 20, 1, MaxPageSize);
        return (number, size);
    }

    /// <summary>Turns a domain rule violation into a field error instead of a server error.</summary>
    public static T Guard<T>(string field, Func<T> create)
    {
        try
        {
            return create();
        }
        catch (ArgumentException)
        {
            throw Invalid(field, MessageKeys.InvalidValue);
        }
    }
}
