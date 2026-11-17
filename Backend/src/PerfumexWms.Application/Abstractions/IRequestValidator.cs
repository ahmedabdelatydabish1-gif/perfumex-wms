namespace PerfumexWms.Application.Abstractions;

/// <summary>Runs the FluentValidation rules for a request and throws a ValidationAppException when they fail.</summary>
public interface IRequestValidator
{
    Task EnsureValidAsync<T>(T request, CancellationToken cancellationToken = default);
    Task ValidateAsync<T>(T request, CancellationToken cancellationToken = default) => EnsureValidAsync(request, cancellationToken);
}
