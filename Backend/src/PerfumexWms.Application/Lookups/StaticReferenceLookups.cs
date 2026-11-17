using System.Security.Cryptography;
using System.Text;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Application.Lookups;

/// <summary>One fixed value of a static reference list. Code is stable; the labels are localized when served.</summary>
public sealed record StaticReferenceEntry(string Code, string NameEn, string NameAr, string? SecondaryText = null);

/// <summary>
/// Serves a fixed list (tracking methods, stock statuses, QC results, product types) so forms take their labels
/// from the API instead of hardcoded option lists. Labels are picked per request from the caller's UI language.
/// </summary>
public sealed class StaticReferenceLookupProvider(string name, IReadOnlyList<StaticReferenceEntry> entries) : ILookupProvider
{
    public string Name { get; } = name;

    public string? ParentLookupName => null;

    public Task<LookupPage> SearchAsync(LookupQuery query, CancellationToken cancellationToken = default)
    {
        var term = ArabicText.Normalize(query.Search);
        var ranked = entries
            .Select(entry => ToItem(entry))
            .Select(item => (Item: item, Rank: LookupRanking.Score(item, term)))
            .Where(pair => pair.Rank.HasValue)
            .OrderBy(pair => pair.Rank!.Value)
            .ThenBy(pair => pair.Item.Name, StringComparer.OrdinalIgnoreCase)
            .Select(pair => pair.Item)
            .ToList();

        var page = query.Paging.Page;
        var pageSize = query.Paging.PageSize;
        var items = ranked.Skip((page - 1) * pageSize).Take(pageSize).ToList();
        return Task.FromResult(new LookupPage(items, ranked.Count, page * pageSize < ranked.Count));
    }

    public Task<IReadOnlyList<LookupItem>> ResolveAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken = default)
    {
        var wanted = ids.ToHashSet();
        IReadOnlyList<LookupItem> result = entries
            .Select(entry => ToItem(entry))
            .Where(item => wanted.Contains(item.Id))
            .ToList();
        return Task.FromResult(result);
    }

    public Task<bool> BelongsToParentAsync(Guid childId, Guid parentId, bool requireActive, CancellationToken cancellationToken = default)
    {
        throw new AppException("lookup_no_parent", MessageKeys.LookupNoParent, 400);
    }

    private LookupItem ToItem(StaticReferenceEntry entry)
    {
        var name = LookupDisplay.Pick(entry.NameAr, entry.NameEn, entry.Code);
        return new LookupItem(
            StableId(Name, entry.Code),
            entry.Code,
            name,
            entry.NameAr,
            entry.NameEn,
            entry.SecondaryText,
            true,
            new Dictionary<string, object?>());
    }

    /// <summary>Same lookup and code always give the same id, so saved selections keep resolving.</summary>
    public static Guid StableId(string lookup, string code) =>
        new(MD5.HashData(Encoding.UTF8.GetBytes($"{lookup}:{code}")));
}
