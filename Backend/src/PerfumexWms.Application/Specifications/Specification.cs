using System.Linq.Expressions;

namespace PerfumexWms.Application.Specifications;

/// <summary>
/// Describes a query: filter, ordering and paging. Evaluated by the infrastructure layer,
/// so application code never depends on EF Core.
/// </summary>
public abstract class Specification<T> where T : class
{
    private readonly List<OrderTerm<T>> _ordering = [];

    public Expression<Func<T, bool>>? Criteria { get; private set; }

    public IReadOnlyList<OrderTerm<T>> Ordering => _ordering;

    public int? Skip { get; private set; }

    public int? Take { get; private set; }

    public bool AsNoTracking { get; protected set; } = true;

    protected void ApplyCriteria(Expression<Func<T, bool>> criteria) => Criteria = criteria;

    protected void AddOrderBy(Expression<Func<T, object>> key) => _ordering.Add(new OrderTerm<T>(key, false));

    protected void AddOrderByDescending(Expression<Func<T, object>> key) => _ordering.Add(new OrderTerm<T>(key, true));

    protected void ApplyPaging(int skip, int take)
    {
        if (skip < 0) throw new ArgumentOutOfRangeException(nameof(skip));
        if (take <= 0) throw new ArgumentOutOfRangeException(nameof(take));

        Skip = skip;
        Take = take;
    }
}

public sealed record OrderTerm<T>(Expression<Func<T, object>> Key, bool Descending);

/// <summary>A specification built from an optional filter, for ad-hoc queries.</summary>
public sealed class QuerySpecification<T> : Specification<T> where T : class
{
    public QuerySpecification(Expression<Func<T, bool>>? criteria = null, bool asNoTracking = true)
    {
        if (criteria is not null) ApplyCriteria(criteria);
        AsNoTracking = asNoTracking;
    }

    public new void AddOrderBy(Expression<Func<T, object>> key) => base.AddOrderBy(key);

    public new void AddOrderByDescending(Expression<Func<T, object>> key) => base.AddOrderByDescending(key);

    public new void ApplyPaging(int skip, int take) => base.ApplyPaging(skip, take);
}
