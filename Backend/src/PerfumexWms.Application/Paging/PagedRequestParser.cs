using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.Paging;

public sealed record SortTerm(string Field, bool Descending);

public static class PagedRequestParser
{
    /// <summary>Parses "name,-createdAt" into ascending and descending terms.</summary>
    public static IReadOnlyList<SortTerm> ParseSort(string? sort)
    {
        if (string.IsNullOrWhiteSpace(sort))
        {
            return [];
        }

        var terms = new List<SortTerm>();
        foreach (var raw in sort.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var descending = raw.StartsWith('-');
            var field = descending ? raw[1..] : raw;
            if (!IsFieldName(field))
            {
                throw Invalid("sort", MessageKeys.SortFormat);
            }

            terms.Add(new SortTerm(field, descending));
        }

        return terms;
    }

    /// <summary>Parses "code:P-1;brand:Guerlain" into field/value pairs.</summary>
    public static IReadOnlyDictionary<string, string> ParseFilter(string? filter)
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        if (string.IsNullOrWhiteSpace(filter))
        {
            return result;
        }

        foreach (var part in filter.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var separator = part.IndexOf(':');
            if (separator <= 0 || separator == part.Length - 1)
            {
                throw Invalid("filter", MessageKeys.FilterFormat);
            }

            var field = part[..separator].Trim();
            var value = part[(separator + 1)..].Trim();
            if (!IsFieldName(field))
            {
                throw Invalid("filter", MessageKeys.FilterFormat);
            }

            result[field] = value;
        }

        return result;
    }

    private static bool IsFieldName(string value) =>
        value.Length > 0 && char.IsLetter(value[0]) && value.All(c => char.IsLetterOrDigit(c) || c == '_');

    private static ValidationAppException Invalid(string field, string messageKey) =>
        new([new FieldError(field, messageKey, messageKey)]);
}
