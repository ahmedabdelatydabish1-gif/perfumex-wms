using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Paging;

namespace PerfumexWms.Infrastructure.Persistence.Queries;

public static class PagedQueryExtensions
{
    /// <summary>Applies filter, search, sort and paging to a query and returns the standard paged result.</summary>
    public static async Task<PagedResult<T>> ToPagedResultAsync<T>(
        this IQueryable<T> query,
        PagedRequest request,
        PagedQueryOptions<T> options,
        CancellationToken cancellationToken = default) where T : class
    {
        query = ApplyFilter(query, request, options);
        query = ApplySearch(query, request, options);

        var total = await query.CountAsync(cancellationToken);
        var ordered = ApplySort(query, request, options);

        var items = await ordered
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<T>(items, total, request.Page, request.PageSize);
    }

    private static IQueryable<T> ApplyFilter<T>(IQueryable<T> query, PagedRequest request, PagedQueryOptions<T> options)
        where T : class
    {
        foreach (var (field, value) in PagedRequestParser.ParseFilter(request.Filter))
        {
            if (!options.Filterable.TryGetValue(field, out var selector))
            {
                throw UnknownField("filter");
            }

            query = query.Where(ExpressionHelpers.Equals(selector, value));
        }

        return query;
    }

    private static IQueryable<T> ApplySearch<T>(IQueryable<T> query, PagedRequest request, PagedQueryOptions<T> options)
        where T : class
    {
        if (string.IsNullOrWhiteSpace(request.Search) || options.Searchable.Count == 0)
        {
            return query;
        }

        return query.Where(ExpressionHelpers.ContainsAny(options.Searchable, request.Search));
    }

    private static IOrderedQueryable<T> ApplySort<T>(IQueryable<T> query, PagedRequest request, PagedQueryOptions<T> options)
        where T : class
    {
        IOrderedQueryable<T>? ordered = null;
        foreach (var term in PagedRequestParser.ParseSort(request.Sort))
        {
            if (!options.Sortable.TryGetValue(term.Field, out var key))
            {
                throw UnknownField("sort");
            }

            ordered = ordered is null
                ? (term.Descending ? query.OrderByDescending(key) : query.OrderBy(key))
                : (term.Descending ? ordered.ThenByDescending(key) : ordered.ThenBy(key));
        }

        return ordered is null
            ? query.OrderBy(options.DefaultOrder)
            : ordered.ThenBy(options.DefaultOrder);
    }

    private static ValidationAppException UnknownField(string field) =>
        new([new FieldError(field, MessageKeys.UnknownField, MessageKeys.UnknownField)]);
}
