namespace PerfumexWms.Application.Abstractions;

/// <summary>Picks the company a new record belongs to: the caller's default when in scope, otherwise their only company.</summary>
public interface IActiveCompanyResolver
{
    Task<Guid> ResolveAsync(CancellationToken cancellationToken = default);
}
