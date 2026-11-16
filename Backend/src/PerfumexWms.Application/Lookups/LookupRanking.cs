namespace PerfumexWms.Application.Lookups;

/// <summary>Ranks a lookup item against a normalized search term: exact → prefix → contains.</summary>
public static class LookupRanking
{
    public const int Exact = 0;
    public const int Prefix = 1;
    public const int Contains = 2;

    /// <summary>Returns the rank, or null when the item does not match. The term must already be normalized.</summary>
    public static int? Score(LookupItem item, string normalizedTerm)
    {
        if (string.IsNullOrEmpty(normalizedTerm))
        {
            return Exact;
        }

        var code = ArabicText.Normalize(item.Code);
        var barcode = ArabicText.Normalize(MetaText(item, LookupMetaKeys.Barcode));
        var reference = ArabicText.Normalize(MetaText(item, LookupMetaKeys.ReferenceNumber));

        if (code == normalizedTerm || barcode == normalizedTerm || reference == normalizedTerm)
        {
            return Exact;
        }

        var texts = new[]
        {
            code,
            barcode,
            reference,
            ArabicText.Normalize(item.Name),
            ArabicText.Normalize(item.NameAr),
            ArabicText.Normalize(item.NameEn),
        };

        if (texts.Any(text => text.StartsWith(normalizedTerm, StringComparison.Ordinal)))
        {
            return Prefix;
        }

        if (texts.Any(text => text.Contains(normalizedTerm, StringComparison.Ordinal)))
        {
            return Contains;
        }

        return null;
    }

    private static string? MetaText(LookupItem item, string key) =>
        item.Meta.TryGetValue(key, out var value) ? value?.ToString() : null;
}
