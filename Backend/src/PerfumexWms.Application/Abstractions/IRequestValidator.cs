namespace PerfumexWms.Application.Abstractions;

/// <summary>Runs the FluentValidation rules for a request and throws a ValidationAppException when they fail.</summary>
public interface IRequestValidator
{
    Task EnsureValidAsync<T>(T request, CancellationToken cancellationToken = default);
}
