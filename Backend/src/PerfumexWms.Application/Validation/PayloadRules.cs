using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.Validation;

/// <summary>Checks shared by drafts and input templates: the form type slug and a bounded JSON object payload.</summary>
public static class PayloadRules
{
    public const int MaxPayloadBytes = 256 * 1024;

    private static readonly Regex FormTypePattern = new(@"^[a-z0-9][a-z0-9._-]{0,99}$", RegexOptions.CultureInvariant);

    public static string ValidateFormType(string? formType)
    {
        var value = formType?.Trim() ?? string.Empty;
        if (!FormTypePattern.IsMatch(value))
        {
            throw new ValidationAppException([new FieldError("formType", MessageKeys.InvalidValue, MessageKeys.InvalidValue)]);
        }

        return value;
    }

    public static string ValidatePayload(string? payloadJson)
    {
        if (string.IsNullOrWhiteSpace(payloadJson))
        {
            throw new ValidationAppException([new FieldError("payloadJson", MessageKeys.Required, MessageKeys.Required)]);
        }

        if (Encoding.UTF8.GetByteCount(payloadJson) > MaxPayloadBytes)
        {
            throw new AppException("draft_too_large", MessageKeys.DraftTooLarge, 413);
        }

        try
        {
            using var document = JsonDocument.Parse(payloadJson);
            if (document.RootElement.ValueKind == JsonValueKind.Object)
            {
                return payloadJson;
            }
        }
        catch (JsonException)
        {
            // Fall through to the field error below.
        }

        throw new ValidationAppException([new FieldError("payloadJson", MessageKeys.InvalidValue, MessageKeys.InvalidValue)]);
    }
}
