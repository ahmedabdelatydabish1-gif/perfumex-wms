using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Validation;

namespace PerfumexWms.Application.Paging;

/// <summary>
/// The standard list query: page, pageSize, sort ("name" or "-createdAt"), filter ("code:P-1;brand:Guerlain") and search.
/// Create validates every value and throws a ValidationAppException with a fix hint when one is wrong.
/// </summary>
public sealed record PagedRequest
{
    public const int DefaultPageSize = 20;
    public const int MaxPageSize = 100;
    public const int MaxSearchLength = 100;

    public int Page { get; private init; } = 1;

    public int PageSize { get; private init; } = DefaultPageSize;

    public string? Sort { get; private init; }

    public string? Filter { get; private init; }

    public string? Search { get; private init; }

    public static PagedRequest Create(
        int? page = null,
        int? pageSize = null,
        string? sort = null,
        string? filter = null,
        string? search = null)
    {
        var request = new PagedRequest
        {
            Page = page ?? 1,
            PageSize = pageSize ?? DefaultPageSize,
            Sort = Clean(sort),
            Filter = Clean(filter),
            Search = Clean(search),
        };

        var result = new PagedRequestValidator().Validate(request);
        if (!result.IsValid)
        {
            throw new ValidationAppException(result.Errors.Select(error => new FieldError(
                RequestValidator.ToFieldPath(error.PropertyName),
                error.ErrorCode,
                error.ErrorMessage)));
        }

        // Parsing throws on malformed sort or filter text, so bad input never reaches the database.
        PagedRequestParser.ParseSort(request.Sort);
        PagedRequestParser.ParseFilter(request.Filter);
        return request;
    }

    private static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
