using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Api.Validation;

/// <summary>Converts model binding failures (wrong types, missing body fields) into the same format as FluentValidation errors.</summary>
public static class ModelStateValidation
{
    public static ValidationAppException ToValidationException(ActionContext context)
    {
        var errors = context.ModelState
            .Where(entry => entry.Value?.Errors.Count > 0)
            .SelectMany(entry => entry.Value!.Errors.Select(_ => new FieldError(
                ToFieldPath(entry.Key),
                "validation.invalid_value",
                MessageKeys.InvalidValue)))
            .ToList();

        return new ValidationAppException(errors);
    }

    private static string ToFieldPath(string key) =>
        string.Join('.', key.Split('.').Select(segment =>
            segment.Length == 0 ? segment : char.ToLowerInvariant(segment[0]) + segment[1..]));
}
