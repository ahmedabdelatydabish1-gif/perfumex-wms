using System.Linq.Expressions;

namespace PerfumexWms.Infrastructure.Persistence.Queries;

internal static class ExpressionHelpers
{
    public static Expression<Func<T, bool>> Equals<T>(Expression<Func<T, string?>> selector, string value)
    {
        var parameter = Expression.Parameter(typeof(T), "x");
        var member = Replace(selector, parameter);
        var body = Expression.Equal(member, Expression.Constant(value, typeof(string)));
        return Expression.Lambda<Func<T, bool>>(body, parameter);
    }

    public static Expression<Func<T, bool>> ContainsAny<T>(IEnumerable<Expression<Func<T, string?>>> selectors, string term)
    {
        var parameter = Expression.Parameter(typeof(T), "x");
        var lowered = term.ToLowerInvariant();
        var toLower = typeof(string).GetMethod(nameof(string.ToLower), Type.EmptyTypes)!;
        var contains = typeof(string).GetMethod(nameof(string.Contains), [typeof(string)])!;

        Expression? any = null;
        foreach (var selector in selectors)
        {
            var member = Replace(selector, parameter);
            var notNull = Expression.NotEqual(member, Expression.Constant(null, typeof(string)));
            var matches = Expression.Call(
                Expression.Call(member, toLower),
                contains,
                Expression.Constant(lowered, typeof(string)));
            var test = Expression.AndAlso(notNull, matches);
            any = any is null ? test : Expression.OrElse(any, test);
        }

        return Expression.Lambda<Func<T, bool>>(any ?? Expression.Constant(false), parameter);
    }

    private static Expression Replace(LambdaExpression selector, ParameterExpression parameter) =>
        new ParameterReplacer(selector.Parameters[0], parameter).Visit(selector.Body)!;

    private sealed class ParameterReplacer(ParameterExpression from, ParameterExpression to) : ExpressionVisitor
    {
        protected override Expression VisitParameter(ParameterExpression node) =>
            node == from ? to : base.VisitParameter(node);
    }
}
