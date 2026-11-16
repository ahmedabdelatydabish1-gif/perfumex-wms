using System.Globalization;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;
using PerfumexWms.Application.Paging;

namespace PerfumexWms.Application.Lookups;

/// <summary>One choice in a searchable select. Name is already picked for the current UI language.</summary>
public sealed record LookupItem(
    Guid Id,
    string Code,
    string Name,
    string? NameAr,
    string? NameEn,
    string? SecondaryText,
    bool IsActive,
    IReadOnlyDictionary<string, object?> Meta);

/// <summary>The lookup response: { items, total, hasMore }.</summary>
public sealed record LookupPage(IReadOnlyList<LookupItem> Items, int Total, bool HasMore);

/// <summary>Keys of Meta that search also matches against, besides code and names.</summary>
public static class LookupMetaKeys
{
    public const string Barcode = "barcode";
    public const string ReferenceNumber = "referenceNumber";
}

public static class LookupDisplay
{
    /// <summary>Picks the Arabic or English name for the current UI language, falling back to the other one, then to the code.</summary>
    public static string Pick(string? nameAr, string? nameEn, string fallback)
    {
        var arabic = CultureInfo.CurrentUICulture.Name.StartsWith("ar", StringComparison.OrdinalIgnoreCase);
        var preferred = arabic ? nameAr : nameEn;
        var other = arabic ? nameEn : nameAr;

        if (!string.IsNullOrWhiteSpace(preferred)) return preferred;
        if (!string.IsNullOrWhiteSpace(other)) return other;
        return fallback;
    }
}

/// <summary>A validated lookup request. Ids, when given, ask for specific items instead of a search.</summary>
public sealed record LookupQuery(PagedRequest Paging, Guid? ParentId, string? Context, IReadOnlyList<Guid> Ids)
{
    public const int MaxIds = 100;

    public string? Search => Paging.Search;

    public static LookupQuery Create(
        int? page,
        int? pageSize,
        string? search,
        Guid? parentId,
        string? context,
        IReadOnlyList<Guid>? ids)
    {
        var paging = PagedRequest.Create(page, pageSize, search: search);

        if (ids is { Count: > MaxIds })
        {
            throw new ValidationAppException([new FieldError("ids", MessageKeys.IdsLimit, MessageKeys.IdsLimit)]);
        }

        return new LookupQuery(
            paging,
            parentId,
            string.IsNullOrWhiteSpace(context) ? null : context.Trim(),
            ids ?? []);
    }
}
