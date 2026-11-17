namespace PerfumexWms.Application.Platform;

public interface IGlobalSearchService
{
    Task<IReadOnlyList<GlobalSearchResultDto>> SearchAsync(string term, CancellationToken ct = default);
}
