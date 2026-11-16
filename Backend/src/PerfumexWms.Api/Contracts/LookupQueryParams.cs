using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Lookups;

namespace PerfumexWms.Api.Contracts;

/// <summary>Query-string binding for the lookup endpoint. ids is a comma-separated list of GUIDs.</summary>
public sealed class LookupQueryParams
{
    public string? Search { get; set; }

    public int? Page { get; set; }

    public int? PageSize { get; set; }

    public Guid? ParentId { get; set; }

    public string? Context { get; set; }

    public string? Ids { get; set; }

    public LookupQuery ToQuery() =>
        LookupQuery.Create(Page, PageSize, Search, ParentId, Context, ParseIds(Ids));

    private static List<Guid> ParseIds(string? raw)
    {
        var result = new List<Guid>();
        if (string.IsNullOrWhiteSpace(raw))
        {
            return result;
        }

        foreach (var part in raw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (!Guid.TryParse(part, out var id))
            {
                throw new ValidationAppException([new FieldError("ids", MessageKeys.InvalidValue, MessageKeys.InvalidValue)]);
            }
            result.Add(id);
        }

        return result;
    }
}
