using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.Common;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>
/// Base for database-backed lookups. Inactive rows are never returned by a search. Each context (for example
/// "putaway") adds its own filter. Matching is done after normalization, over at most MaxCandidates rows,
/// so a table larger than that should override SearchPrefilter with a database-side filter.
/// </summary>
public abstract class EntityLookupProvider<TEntity>(AppDbContext context) : ILookupProvider
    where TEntity : BaseEntity
{
    /// <summary>Upper bound on rows loaded for one search. Results beyond it are not counted in total.</summary>
    public const int MaxCandidates = 2000;

    public abstract string Name { get; }

    /// <summary>The rows that count as active. Inactive rows are never offered for selection.</summary>
    protected abstract Expression<Func<TEntity, bool>> IsActive { get; }

    protected abstract LookupItem ToItem(TEntity entity);

    /// <summary>Filters for each allowed context. A context not listed here is rejected.</summary>
    protected virtual IReadOnlyDictionary<string, Expression<Func<TEntity, bool>>> Contexts { get; } =
        new Dictionary<string, Expression<Func<TEntity, bool>>>();

    /// <summary>Returns the filter for a parent id (for example the warehouse of a location), or null when the lookup has no parent.</summary>
    protected virtual Expression<Func<TEntity, bool>>? ParentFilter(Guid parentId) => null;

    /// <summary>Optional database-side filter that narrows candidates before in-memory matching. Must not exclude rows a match needs.</summary>
    protected virtual Expression<Func<TEntity, bool>>? SearchPrefilter(string term) => null;

    public async Task<LookupPage> SearchAsync(LookupQuery query, CancellationToken cancellationToken = default)
    {
        var rows = context.Set<TEntity>().AsNoTracking().Where(IsActive);

        if (query.Context is { } contextName)
        {
            rows = rows.Where(ContextFilter(contextName));
        }

        if (query.ParentId is { } parentId)
        {
            var parent = ParentFilter(parentId)
                ?? throw new ValidationAppException([new FieldError("parentId", MessageKeys.UnknownField, MessageKeys.UnknownField)]);
            rows = rows.Where(parent);
        }

        var normalizedTerm = ArabicText.Normalize(query.Search);
        if (!string.IsNullOrEmpty(normalizedTerm) && SearchPrefilter(query.Search!.Trim()) is { } prefilter)
        {
            rows = rows.Where(prefilter);
        }

        var candidates = await rows.Take(MaxCandidates).ToListAsync(cancellationToken);
        var ranked = candidates
            .Select(entity => ToItem(entity))
            .Select(item => (Item: item, Rank: LookupRanking.Score(item, normalizedTerm)))
            .Where(entry => entry.Rank.HasValue)
            .OrderBy(entry => entry.Rank!.Value)
            .ThenBy(entry => entry.Item.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(entry => entry.Item.Code, StringComparer.OrdinalIgnoreCase)
            .ThenBy(entry => entry.Item.Id)
            .Select(entry => entry.Item)
            .ToList();

        var page = query.Paging.Page;
        var pageSize = query.Paging.PageSize;
        var items = ranked.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return new LookupPage(items, ranked.Count, page * pageSize < ranked.Count);
    }

    public async Task<IReadOnlyList<LookupItem>> ResolveAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken = default)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var idArray = ids.ToArray();
        var entities = await context.Set<TEntity>()
            .AsNoTracking()
            .Where(entity => idArray.Contains(entity.Id))
            .ToListAsync(cancellationToken);

        return entities.Select(ToItem).ToList();
    }

    private Expression<Func<TEntity, bool>> ContextFilter(string contextName) =>
        Contexts.TryGetValue(contextName, out var filter)
            ? filter
            : throw new ValidationAppException([new FieldError("context", MessageKeys.UnknownField, MessageKeys.UnknownField)]);
}
