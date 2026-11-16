using System.Globalization;
using System.Resources;

namespace PerfumexWms.Application.Localization;

/// <summary>
/// API message texts, read from the Messages.resx (English, default) and Messages.ar.resx (Arabic) resource files.
/// Each key has a fix hint stored under "hint." + key. Unknown cultures fall back to English.
/// </summary>
public static class Messages
{
    private static readonly ResourceManager Resources =
        new("PerfumexWms.Application.Localization.Messages", typeof(Messages).Assembly);

    /// <summary>Returns the text for a key in the requested culture, or the key itself when it is unknown.</summary>
    public static string Get(string key, string? culture) => Lookup(key, culture) ?? key;

    /// <summary>Returns the fix hint for a key, or null when the key has none.</summary>
    public static string? GetHint(string key, string? culture) => Lookup("hint." + key, culture);

    public static bool IsArabic(string? culture) =>
        culture is not null && culture.StartsWith("ar", StringComparison.OrdinalIgnoreCase);

    /// <summary>The Arabic resource set on its own, without English fallback. Used to check that every text is translated.</summary>
    public static ResourceSet? ArabicResources() =>
        Resources.GetResourceSet(new CultureInfo("ar"), createIfNotExists: true, tryParents: false);

    /// <summary>The English (default) resource set on its own.</summary>
    public static ResourceSet? EnglishResources() =>
        Resources.GetResourceSet(CultureInfo.InvariantCulture, createIfNotExists: true, tryParents: false);

    private static string? Lookup(string key, string? culture)
    {
        var target = IsArabic(culture) ? new CultureInfo("ar") : CultureInfo.InvariantCulture;
        return Resources.GetString(key, target);
    }
}
