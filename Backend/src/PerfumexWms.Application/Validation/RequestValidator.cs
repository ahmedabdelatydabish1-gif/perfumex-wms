using System.Text;
using FluentValidation;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;

namespace PerfumexWms.Application.Validation;

public sealed class RequestValidator(IServiceProvider services) : IRequestValidator
{
    public async Task EnsureValidAsync<T>(T request, CancellationToken cancellationToken = default)
    {
        var validator = services.GetService(typeof(IValidator<T>)) as IValidator<T>;
        if (validator is null)
        {
            return;
        }

        var result = await validator.ValidateAsync(request, cancellationToken);
        if (result.IsValid)
        {
            return;
        }

        throw new ValidationAppException(result.Errors.Select(error => new FieldError(
            ToFieldPath(error.PropertyName),
            error.ErrorCode ?? "validation.invalid_value",
            error.ErrorMessage)));
    }

    /// <summary>Converts "Items[0].Code" into the client path "items[0].code".</summary>
    internal static string ToFieldPath(string? propertyName)
    {
        if (string.IsNullOrEmpty(propertyName))
        {
            return string.Empty;
        }

        var builder = new StringBuilder(propertyName.Length);
        var startOfSegment = true;
        foreach (var character in propertyName)
        {
            if (character == '.')
            {
                builder.Append(character);
                startOfSegment = true;
                continue;
            }

            builder.Append(startOfSegment ? char.ToLowerInvariant(character) : character);
            startOfSegment = false;
        }

        return builder.ToString();
    }
}
