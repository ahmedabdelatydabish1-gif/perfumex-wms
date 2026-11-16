using PerfumexWms.Application.Paging;

namespace PerfumexWms.Api.Contracts;

/// <summary>Query-string binding for the standard list contract.</summary>
public sealed class PagedQuery
{
    public int? Page { get; set; }

    public int? PageSize { get; set; }

    public string? Sort { get; set; }

    public string? Filter { get; set; }

    public string? Search { get; set; }

    public PagedRequest ToRequest() => PagedRequest.Create(Page, PageSize, Sort, Filter, Search);
}
