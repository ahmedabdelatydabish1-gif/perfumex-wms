using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Lookups;
using PerfumexWms.Domain.Common;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Lookups;

/// <summary>
/// Base for database-backed lookups. Every search and every ids request first checks that the caller has the
/// lookup's permission and an assigned company. Rows are then narrowed to the caller's company, branch and warehouse
/// scope by the database context's query filters, so records outside that scope are never returned.
/// Inactive rows are never returned by a search. Each context (for example "putaway") adds its own filter.
/// Matching is done after normalization, over at most MaxCandidates rows.
/// </summary>
public abstract class EntityLookupProvider<TEntity>(AppDbContext context, ICurrentUser currentUser, IPermissionAuthorizer permissions)
    : ILookupProvider
    where TEntity : BaseEntity
{
    /// <summary>Upper bound on rows loaded for one search. Results beyond it are not counted in total.</summary>
    public const int MaxCandidates = 2000;

    public abstract string Name { get; }

    /// <summary>The permission the caller must hold, for example "Warehouse.View".</summary>
    protected abstract string RequiredPermission { get; }

    public virtual string? ParentLookupName => null;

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
        await EnsureAccessAsync(cancellationToken);

        var rows = context.Set<TEntity>().AsNoTracking().Where(IsActive);

        if (query.Context is { } contextName)
        {
            rows = rows.Where(ContextFilter(contextName));
        }

        if (query.ParentId is { } parentId)
        {
            rows = rows.Where(RequireParentFilter(parentId));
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

    /// <summary>Hydrates selected ids in the order asked. Inactive rows are returned and flagged, not dropped.</summary>
    public async Task<IReadOnlyList<LookupItem>> ResolveAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken = default)
    {
        await EnsureAccessAsync(cancellationToken);

        if (ids.Count == 0)
        {
            return [];
        }

        var requested = ids.Distinct().ToArray();
        var entities = await context.Set<TEntity>()
            .AsNoTracking()
            .Where(entity => requested.Contains(entity.Id))
            .ToListAsync(cancellationToken);

        var isActive = IsActive.Compile();
        var byId = entities.ToDictionary(entity => entity.Id);
        var result = new List<LookupItem>(requested.Length);

        foreach (var id in requested)
        {
            if (!byId.TryGetValue(id, out var entity))
            {
                continue;
            }

            var item = ToItem(entity);
            result.Add(item with { IsActive = isActive(entity) });
        }

        return result;
    }

    /// <summary>Checks that a child record (for example a location) belongs to the given parent (for example its warehouse).</summary>
    public async Task<bool> BelongsToParentAsync(Guid childId, Guid parentId, bool requireActive, CancellationToken cancellationToken = default)
    {
        await EnsureAccessAsync(cancellationToken);

        var rows = context.Set<TEntity>()
            .AsNoTracking()
            .Where(entity => entity.Id == childId)
            .Where(RequireParentFilter(parentId));

        if (requireActive)
        {
            rows = rows.Where(IsActive);
        }

        return await rows.AnyAsync(cancellationToken);
    }

    private async Task EnsureAccessAsync(CancellationToken cancellationToken)
    {
        if (currentUser.IsSystemContext)
        {
            return;
        }

        // Company isolation: a caller with no assigned company sees nothing.
        if (currentUser.CompanyIds.Count == 0 || !Guid.TryParse(currentUser.UserId, out var userId))
        {
            throw new ScopeForbiddenException();
        }

        if (!await permissions.HasPermissionAsync(userId, RequiredPermission, cancellationToken))
        {
            throw new PermissionDeniedException();
        }
    }

    private Expression<Func<TEntity, bool>> RequireParentFilter(Guid parentId) =>
        ParentFilter(parentId) ?? throw new AppException("lookup_no_parent", MessageKeys.LookupNoParent, 400);

    private Expression<Func<TEntity, bool>> ContextFilter(string contextName) =>
        Contexts.TryGetValue(contextName, out var filter)
            ? filter
            : throw new AppException("validation_failed", MessageKeys.UnknownField, 400, [new Application.Exceptions.FieldError("context", MessageKeys.UnknownField, MessageKeys.UnknownField)]);
}
