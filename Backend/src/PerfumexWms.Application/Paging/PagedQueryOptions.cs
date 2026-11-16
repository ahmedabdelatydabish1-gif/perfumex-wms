using System.Linq.Expressions;

namespace PerfumexWms.Application.Paging;

/// <summary>
/// Declares which fields a list endpoint allows for filtering, sorting and search.
/// Anything not declared here is rejected with an "unknown field" error.
/// </summary>
public sealed class PagedQueryOptions<T> where T : class
{
    /// <summary>Filter fields and the text they compare with (exact match).</summary>
    public Dictionary<string, Expression<Func<T, string?>>> Filterable { get; } = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>Sort fields.</summary>
    public Dictionary<string, Expression<Func<T, object?>>> Sortable { get; } = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>Text fields that the search term is matched against (contains, case-insensitive).</summary>
    public List<Expression<Func<T, string?>>> Searchable { get; } = [];

    /// <summary>Used when no sort is given, and as the final tie-breaker so paging stays stable.</summary>
    public required Expression<Func<T, object?>> DefaultOrder { get; init; }
}
