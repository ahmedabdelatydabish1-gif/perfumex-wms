using System.Globalization;
using System.Text.RegularExpressions;

namespace PerfumexWms.Application.Barcodes;

/// <summary>What a scanned value turned out to be.</summary>
public static class ScanKinds
{
    /// <summary>A GS1 element string (DataMatrix, GS1-128, GS1 QR): application identifiers with values.</summary>
    public const string Gs1 = "GS1";
    /// <summary>A plain 18-digit SSCC (pallet or carton).</summary>
    public const string Sscc = "SSCC";
    /// <summary>A plain EAN-8, UPC-A, EAN-13 or GTIN-14.</summary>
    public const string Gtin = "GTIN";
    /// <summary>Not a GS1 code (for example an internal SKU); no GS1 rule applies.</summary>
    public const string Other = "Other";
}

/// <summary>One application identifier and its value, as read.</summary>
public sealed record Gs1Element(string Ai, string Name, string Value);

/// <summary>A reason the scan was refused. <see cref="Code"/> is a translation key; <see cref="Ai"/> names the field when there is one.</summary>
public sealed record Gs1Error(string Code, string? Ai = null);

public sealed record Gs1ParseResult(
    string Kind,
    bool IsValid,
    string? Symbology,
    string? Gtin,
    string? Batch,
    DateOnly? Expiry,
    DateOnly? BestBefore,
    DateOnly? ProductionDate,
    string? Serial,
    string? Sscc,
    int? Quantity,
    IReadOnlyList<Gs1Element> Elements,
    IReadOnlyList<Gs1Error> Errors);

/// <summary>
/// Reads GS1 codes (tasks20 T110, T111; F01): a GS1 element string from a DataMatrix, GS1-128 or GS1 QR
/// (raw with the GS separator, or written with brackets such as "(01)…(17)…(10)…"), a plain SSCC, or a plain
/// EAN-8, UPC-A, EAN-13 or GTIN-14. Check digits, dates and the GS1 character set are checked; a code that
/// looks like GS1 but breaks a rule is refused with the reasons, never guessed. Pure: no database.
/// </summary>
public static class Gs1Parser
{
    /// <summary>The GS separator (FNC1 in the data), as scanners send it.</summary>
    public const char GroupSeparator = '\u001D';

    private enum Format { Numeric, Text, Date }

    private sealed record AiSpec(string Ai, string Name, Format Format, int Length, bool Fixed, bool CheckDigit = false);

    // Only the identifiers a perfume warehouse meets. An identifier not in this list is refused,
    // because in a raw string its length is unknown and the rest could not be read safely.
    private static readonly AiSpec[] Specs =
    [
        new("00", "SSCC", Format.Numeric, 18, true, true),
        new("01", "GTIN", Format.Numeric, 14, true, true),
        new("02", "CONTENT", Format.Numeric, 14, true, true),
        new("10", "BATCH/LOT", Format.Text, 20, false),
        new("11", "PROD DATE", Format.Date, 6, true),
        new("13", "PACK DATE", Format.Date, 6, true),
        new("15", "BEST BEFORE", Format.Date, 6, true),
        new("16", "SELL BY", Format.Date, 6, true),
        new("17", "USE BY", Format.Date, 6, true),
        new("21", "SERIAL", Format.Text, 20, false),
        new("30", "VAR. COUNT", Format.Numeric, 8, false),
        new("37", "COUNT", Format.Numeric, 8, false),
        new("240", "ADDITIONAL ID", Format.Text, 30, false),
        new("241", "CUST. PART No.", Format.Text, 30, false),
        new("400", "ORDER NUMBER", Format.Text, 30, false),
        new("410", "SHIP TO LOC", Format.Numeric, 13, true, true),
        new("414", "LOC No.", Format.Numeric, 13, true, true),
        .. Enumerable.Range(0, 6).Select(d => new AiSpec($"310{d}", "NET WEIGHT (kg)", Format.Numeric, 6, true)),
        .. Enumerable.Range(0, 6).Select(d => new AiSpec($"330{d}", "GROSS WEIGHT (kg)", Format.Numeric, 6, true)),
    ];

    private static readonly Dictionary<string, AiSpec> ByAi = Specs.ToDictionary(s => s.Ai);

    // GS1 General Specifications, figure 7.11-1: the 82 characters allowed in text fields.
    private const string Charset82 = "!\"%&'()*+,-./0123456789:;<=>?ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";

    private static readonly Regex BracketAi = new(@"\((\d{2,4})\)", RegexOptions.Compiled);

    public static Gs1ParseResult Parse(string? input, DateOnly today)
    {
        var value = (input ?? string.Empty).Trim().Replace("<GS>", GroupSeparator.ToString(), StringComparison.OrdinalIgnoreCase);
        if (value.Length == 0)
            return Result(ScanKinds.Other, null, [], [new Gs1Error("scan.empty")]);

        // A symbology identifier ("]d2" DataMatrix, "]C1" GS1-128, "]Q3" GS1 QR, "]e0" GS1 DataBar) says GS1 for certain.
        string? symbology = null;
        if (value.Length >= 3 && value[0] == ']')
        {
            symbology = value[..3];
            value = value[3..];
        }
        var gs1Symbology = symbology is "]d2" or "]C1" or "]Q3" or "]e0" or "]J1";
        value = value.TrimStart(GroupSeparator);

        if (value.StartsWith('('))
            return ParseBracketed(value, symbology, today);

        if (!gs1Symbology && value.All(char.IsAsciiDigit))
        {
            switch (value.Length)
            {
                case 18:
                    return CheckDigitOk(value)
                        ? Result(ScanKinds.Sscc, symbology, [new Gs1Element("00", "SSCC", value)], [])
                        : Result(ScanKinds.Sscc, symbology, [], [new Gs1Error("scan.checkDigit", "00")]);
                case 8 or 12 or 13 or 14:
                    var gtin = value.PadLeft(14, '0');
                    return CheckDigitOk(value)
                        ? Result(ScanKinds.Gtin, symbology, [new Gs1Element("01", "GTIN", gtin)], [])
                        : Result(ScanKinds.Gtin, symbology, [], [new Gs1Error("scan.checkDigit", "01")]);
            }
        }

        if (gs1Symbology || value.Contains(GroupSeparator) || LooksLikeRawGs1(value))
            return ParseRaw(value, symbology, today);

        return Result(ScanKinds.Other, symbology, [], []);
    }

    /// <summary>GS1 mod-10 check: the last digit checks the others (GTIN-8/12/13/14, SSCC, GLN).</summary>
    public static bool CheckDigitOk(string digits)
    {
        if (digits.Length < 2 || !digits.All(char.IsAsciiDigit)) return false;
        var sum = 0;
        var weight = 3;
        for (var i = digits.Length - 2; i >= 0; i--)
        {
            sum += (digits[i] - '0') * weight;
            weight = weight == 3 ? 1 : 3;
        }
        return (10 - sum % 10) % 10 == digits[^1] - '0';
    }

    // Without a symbology identifier or a separator, only an unmistakable start counts as GS1:
    // (00) plus 18 digits, or (01)/(02) plus 14 digits, followed by more data.
    private static bool LooksLikeRawGs1(string value) =>
        (value.StartsWith("00") && value.Length >= 20 && value[..20].All(char.IsAsciiDigit))
        || ((value.StartsWith("01") || value.StartsWith("02")) && value.Length > 16 && value[..16].All(char.IsAsciiDigit));

    private static Gs1ParseResult ParseRaw(string value, string? symbology, DateOnly today)
    {
        var elements = new List<Gs1Element>();
        var errors = new List<Gs1Error>();
        var position = 0;
        while (position < value.Length)
        {
            if (value[position] == GroupSeparator) { position++; continue; }

            var spec = MatchAi(value, position);
            if (spec is null)
            {
                errors.Add(new Gs1Error("scan.unknownAi", new string(value.Skip(position).Take(2).ToArray())));
                break;
            }
            position += spec.Ai.Length;

            string data;
            if (spec.Fixed)
            {
                if (position + spec.Length > value.Length)
                {
                    errors.Add(new Gs1Error("scan.length", spec.Ai));
                    break;
                }
                data = value.Substring(position, spec.Length);
                position += spec.Length;
            }
            else
            {
                var end = value.IndexOf(GroupSeparator, position);
                if (end < 0) end = value.Length;
                data = value[position..end];
                position = end;
            }
            AddElement(spec, data, today, elements, errors);
        }
        return Build(elements, errors, symbology, today);
    }

    private static Gs1ParseResult ParseBracketed(string value, string? symbology, DateOnly today)
    {
        var elements = new List<Gs1Element>();
        var errors = new List<Gs1Error>();
        var matches = BracketAi.Matches(value);
        if (matches.Count == 0 || matches[0].Index != 0)
            return Result(ScanKinds.Gs1, symbology, [], [new Gs1Error("scan.format")]);

        for (var i = 0; i < matches.Count; i++)
        {
            var ai = matches[i].Groups[1].Value;
            var start = matches[i].Index + matches[i].Length;
            var end = i + 1 < matches.Count ? matches[i + 1].Index : value.Length;
            var data = value[start..end].Trim(GroupSeparator);
            if (!ByAi.TryGetValue(ai, out var spec))
            {
                errors.Add(new Gs1Error("scan.unknownAi", ai));
                continue;
            }
            AddElement(spec, data, today, elements, errors);
        }
        return Build(elements, errors, symbology, today);
    }

    private static AiSpec? MatchAi(string value, int position)
    {
        for (var length = 2; length <= 4 && position + length <= value.Length; length++)
            if (ByAi.TryGetValue(value.Substring(position, length), out var spec))
                return spec;
        return null;
    }

    private static void AddElement(AiSpec spec, string data, DateOnly today, List<Gs1Element> elements, List<Gs1Error> errors)
    {
        if (elements.Any(e => e.Ai == spec.Ai))
        {
            errors.Add(new Gs1Error("scan.duplicateAi", spec.Ai));
            return;
        }
        var lengthOk = spec.Fixed ? data.Length == spec.Length : data.Length >= 1 && data.Length <= spec.Length;
        if (!lengthOk)
        {
            errors.Add(new Gs1Error("scan.length", spec.Ai));
            return;
        }
        switch (spec.Format)
        {
            case Format.Numeric or Format.Date when !data.All(char.IsAsciiDigit):
                errors.Add(new Gs1Error("scan.notNumeric", spec.Ai));
                return;
            case Format.Text when !data.All(c => Charset82.Contains(c)):
                errors.Add(new Gs1Error("scan.charset", spec.Ai));
                return;
            case Format.Date when ReadDate(data, today) is null:
                errors.Add(new Gs1Error("scan.date", spec.Ai));
                return;
        }
        if (spec.CheckDigit && !CheckDigitOk(data))
        {
            errors.Add(new Gs1Error("scan.checkDigit", spec.Ai));
            return;
        }
        elements.Add(new Gs1Element(spec.Ai, spec.Name, data));
    }

    /// <summary>
    /// YYMMDD. Day 00 means the last day of the month. The century follows GS1 General Specifications 7.12:
    /// a year more than 50 years ahead of today is in the past century, one more than 49 years back is in the next.
    /// </summary>
    public static DateOnly? ReadDate(string yymmdd, DateOnly today)
    {
        if (yymmdd.Length != 6 || !yymmdd.All(char.IsAsciiDigit)) return null;
        var yy = int.Parse(yymmdd[..2], CultureInfo.InvariantCulture);
        var month = int.Parse(yymmdd[2..4], CultureInfo.InvariantCulture);
        var day = int.Parse(yymmdd[4..], CultureInfo.InvariantCulture);
        if (month is < 1 or > 12) return null;

        var century = today.Year / 100 * 100;
        var difference = yy - today.Year % 100;
        var year = difference switch
        {
            >= 51 => century - 100 + yy,
            <= -50 => century + 100 + yy,
            _ => century + yy,
        };
        var lastDay = DateTime.DaysInMonth(year, month);
        if (day == 0) day = lastDay;
        return day <= lastDay ? new DateOnly(year, month, day) : null;
    }

    private static Gs1ParseResult Build(List<Gs1Element> elements, List<Gs1Error> errors, string? symbology, DateOnly today)
    {
        if (elements.Count == 0 && errors.Count == 0)
            errors.Add(new Gs1Error("scan.format"));
        return Result(ScanKinds.Gs1, symbology, elements, errors, today);
    }

    private static Gs1ParseResult Result(string kind, string? symbology, IReadOnlyList<Gs1Element> elements, IReadOnlyList<Gs1Error> errors, DateOnly today = default)
    {
        string? Get(string ai) => elements.FirstOrDefault(e => e.Ai == ai)?.Value;
        DateOnly? Date(string ai) => Get(ai) is { } v ? ReadDate(v, today) : null;
        int? Count() => (Get("37") ?? Get("30")) is { } c && int.TryParse(c, NumberStyles.None, CultureInfo.InvariantCulture, out var n) ? n : null;

        var valid = errors.Count == 0 && elements.Count > 0;
        return new Gs1ParseResult(
            kind,
            kind != ScanKinds.Other && valid,
            symbology,
            Get("01"),
            Get("10"),
            Date("17"),
            Date("15"),
            Date("11"),
            Get("21"),
            Get("00"),
            Count(),
            elements,
            errors);
    }
}
