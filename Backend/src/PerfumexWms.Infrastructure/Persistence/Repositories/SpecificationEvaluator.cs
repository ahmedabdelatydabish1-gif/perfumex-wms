using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Specifications;

namespace PerfumexWms.Infrastructure.Persistence.Repositories;

public static class SpecificationEvaluator
{
    public static IQueryable<T> Apply<T>(IQueryable<T> query, Specification<T> specification, bool includePaging = true)
        where T : class
    {
        if (specification.Criteria is not null)
        {
            query = query.Where(specification.Criteria);
        }

        IOrderedQueryable<T>? ordered = null;
        foreach (var term in specification.Ordering)
        {
            ordered = ordered is null
                ? (term.Descending ? query.OrderByDescending(term.Key) : query.OrderBy(term.Key))
                : (term.Descending ? ordered.ThenByDescending(term.Key) : ordered.ThenBy(term.Key));
        }

        if (ordered is not null)
        {
            query = ordered;
        }

        if (includePaging)
        {
            if (specification.Skip is { } skip) query = query.Skip(skip);
            if (specification.Take is { } take) query = query.Take(take);
        }

        return specification.AsNoTracking ? query.AsNoTracking() : query;
    }
}
