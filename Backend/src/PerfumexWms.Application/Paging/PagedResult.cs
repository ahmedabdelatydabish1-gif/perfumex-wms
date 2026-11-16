namespace PerfumexWms.Application.Paging;

/// <summary>The standard paged-list response: { items, total, page, pageSize }.</summary>
public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);
