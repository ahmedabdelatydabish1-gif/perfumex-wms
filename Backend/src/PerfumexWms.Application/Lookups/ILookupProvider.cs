namespace PerfumexWms.Application.Lookups;

/// <summary>Serves one named lookup (for example "warehouses") to the searchable selects.</summary>
public interface ILookupProvider
{
    /// <summary>The name used in the URL: GET /api/v1/lookups/{Name}.</summary>
    string Name { get; }

    /// <summary>The lookup that parentId refers to (for example "warehouses" for "locations"), or null when this lookup has no parent.</summary>
    string? ParentLookupName { get; }

    Task<LookupPage> SearchAsync(LookupQuery query, CancellationToken cancellationToken = default);

    /// <summary>Returns the given items in the order asked, even when inactive (flagged), so forms can show a value selected earlier.</summary>
    Task<IReadOnlyList<LookupItem>> ResolveAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken = default);

    /// <summary>True when the child exists, is visible to the caller, is active when requireActive is set, and belongs to the parent.</summary>
    Task<bool> BelongsToParentAsync(Guid childId, Guid parentId, bool requireActive, CancellationToken cancellationToken = default);
}

/// <summary>Finds the provider for a lookup name.</summary>
public interface ILookupRegistry
{
    ILookupProvider Get(string name);
}
