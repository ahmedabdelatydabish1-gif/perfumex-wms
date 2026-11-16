using System.Text;

namespace PerfumexWms.Application.Lookups;

/// <summary>
/// Normalizes Arabic and Latin text for matching: removes diacritics and tatweel, unifies alef, taa marbuta,
/// alef maqsura, hamza seats and letter case, and collapses spaces. "أحمد" and "احمد" then match each other.
/// </summary>
public static class ArabicText
{
    public static string Normalize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        var builder = new StringBuilder(value.Length);
        foreach (var character in value.Normalize(NormalizationForm.FormKC))
        {
            if (IsDiacritic(character))
            {
                continue;
            }

            if (char.IsWhiteSpace(character))
            {
                if (builder.Length > 0 && builder[^1] != ' ')
                {
                    builder.Append(' ');
                }
                continue;
            }

            builder.Append(Fold(character));
        }

        return builder.ToString().Trim();
    }

    private static bool IsDiacritic(char character) =>
        (character >= '\u064B' && character <= '\u065F') ||
        character == '\u0670' ||
        character == '\u0640' ||
        (character >= '\u06D6' && character <= '\u06ED');

    private static char Fold(char character) => character switch
    {
        'أ' or 'إ' or 'آ' or 'ٱ' => 'ا',
        'ى' => 'ي',
        'ة' => 'ه',
        'ؤ' => 'و',
        'ئ' => 'ي',
        _ => char.ToLowerInvariant(character),
    };
}
