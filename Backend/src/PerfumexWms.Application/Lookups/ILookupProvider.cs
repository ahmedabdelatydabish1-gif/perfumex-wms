namespace PerfumexWms.Application.Lookups;

/// <summary>Serves one named lookup (for example "brands" or "warehouses") to the searchable selects.</summary>
public interface ILookupProvider
{
    /// <summary>The name used in the URL: GET /api/v1/lookups/{Name}.</summary>
    string Name { get; }

    Task<LookupPage> SearchAsync(LookupQuery query, CancellationToken cancellationToken = default);

    /// <summary>Returns the given items even when inactive, so forms can show a value that was selected earlier.</summary>
    Task<IReadOnlyList<LookupItem>> ResolveAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken = default);
}

/// <summary>Finds the provider for a lookup name.</summary>
public interface ILookupRegistry
{
    ILookupProvider Get(string name);
}
