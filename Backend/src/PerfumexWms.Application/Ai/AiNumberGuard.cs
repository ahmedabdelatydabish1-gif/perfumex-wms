using System.Globalization;
using System.Text;
using System.Text.Json;

namespace PerfumexWms.Application.Ai;

/// <summary>
/// CLAUDE.md rule 4 and docs/AI_HOOKUP.md: every number the AI states must come from a tool result, so every number in a card's
/// text must appear in its facts. A token with letters (A-03, B-2291, 100ml, SO-2026-0412) is an identifier, not a stated number.
/// Arabic-Indic digits are read as digits. A number matches a numeric fact of the same value, or appears inside a text fact
/// (for example an item name "Oud Royal 100 ml" or a date "2026-11-27").
/// </summary>
public static class AiNumberGuard
{
    public static IReadOnlyList<string> UnbackedNumbers(IEnumerable<string?> texts, IEnumerable<JsonElement> factValues)
    {
        var numericFacts = new List<decimal>();
        var textFacts = new List<string>();
        foreach (var value in factValues) Collect(value, numericFacts, textFacts);

        var missing = new List<string>();
        foreach (var text in texts)
        {
            if (string.IsNullOrWhiteSpace(text)) continue;
            foreach (var token in NumberTokens(Normalize(text)))
            {
                if (IsBacked(token, numericFacts, textFacts)) continue;
                if (!missing.Contains(token)) missing.Add(token);
            }
        }
        return missing;
    }

    private static void Collect(JsonElement value, List<decimal> numbers, List<string> texts)
    {
        switch (value.ValueKind)
        {
            case JsonValueKind.Number when value.TryGetDecimal(out var number):
                numbers.Add(number);
                break;
            case JsonValueKind.String:
                var text = Normalize(value.GetString() ?? string.Empty);
                texts.Add(text);
                if (decimal.TryParse(text, NumberStyles.Number, CultureInfo.InvariantCulture, out var parsed)) numbers.Add(parsed);
                break;
            case JsonValueKind.Array:
                foreach (var item in value.EnumerateArray()) Collect(item, numbers, texts);
                break;
            case JsonValueKind.Object:
                foreach (var property in value.EnumerateObject()) Collect(property.Value, numbers, texts);
                break;
        }
    }

    private static bool IsBacked(string token, List<decimal> numbers, List<string> texts)
    {
        if (texts.Any(text => ContainsAsWholeToken(text, token))) return true;
        var plain = token.TrimEnd('%');
        // "1,200" is a thousands separator; "2,5" would be a decimal comma, which the facts should not need.
        var invariant = plain.Contains('.') ? plain.Replace(",", string.Empty) : plain.Replace(",", string.Empty);
        return decimal.TryParse(invariant, NumberStyles.Number, CultureInfo.InvariantCulture, out var value) && numbers.Any(n => n == value);
    }

    private static bool ContainsAsWholeToken(string text, string token)
    {
        var index = text.IndexOf(token, StringComparison.Ordinal);
        while (index >= 0)
        {
            var before = index == 0 ? ' ' : text[index - 1];
            var afterIndex = index + token.Length;
            var after = afterIndex >= text.Length ? ' ' : text[afterIndex];
            if (!char.IsDigit(before) && !char.IsDigit(after)) return true;
            index = text.IndexOf(token, index + 1, StringComparison.Ordinal);
        }
        return false;
    }

    /// <summary>Whitespace-separated tokens made only of digits and number punctuation, without letters.</summary>
    private static IEnumerable<string> NumberTokens(string text)
    {
        foreach (var raw in text.Split([' ', '\t', '\n', '\r', '(', ')', '[', ']', '{', '}', '"', '\'', '«', '»', ';', '!', '?', '؟', '،', '|'], StringSplitOptions.RemoveEmptyEntries))
        {
            var token = raw.Trim('.', ',', ':', '-', '/', '+', '*', '=', '…');
            if (token.Length == 0 || !token.Any(char.IsDigit)) continue;
            if (token.Any(char.IsLetter)) continue; // an identifier such as A-03 or 100ml
            if (token.All(c => char.IsDigit(c) || c is '.' or ',' or ':' or '-' or '/' or '%')) yield return token;
        }
    }

    /// <summary>Arabic-Indic and Persian digits to ASCII; the Arabic decimal and thousands separators to . and ,.</summary>
    public static string Normalize(string text)
    {
        var builder = new StringBuilder(text.Length);
        foreach (var c in text)
        {
            builder.Append(c switch
            {
                >= '٠' and <= '٩' => (char)('0' + (c - '٠')),
                >= '۰' and <= '۹' => (char)('0' + (c - '۰')),
                '٫' => '.',
                '٬' => ',',
                _ => c,
            });
        }
        return builder.ToString();
    }
}
