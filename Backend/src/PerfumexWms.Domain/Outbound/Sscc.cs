namespace PerfumexWms.Domain.Outbound;

/// <summary>
/// SSCC (GS1 serial shipping container code, 18 digits) for a shipping package (tasks20 T143, F44): extension digit, GS1 company
/// prefix, serial reference padded to fill 17 digits, and the GS1 mod-10 check digit.
/// </summary>
public static class Sscc
{
    public static string Build(char extension, string companyPrefix, long serial)
    {
        if (!char.IsAsciiDigit(extension)) throw new ArgumentException("The extension is one digit.", nameof(extension));
        if (string.IsNullOrWhiteSpace(companyPrefix) || !companyPrefix.All(char.IsAsciiDigit) || companyPrefix.Length is < 6 or > 12)
            throw new ArgumentException("The GS1 company prefix is 6 to 12 digits.", nameof(companyPrefix));
        var serialDigits = 16 - companyPrefix.Length;
        var serialText = serial.ToString(System.Globalization.CultureInfo.InvariantCulture);
        if (serial < 0 || serialText.Length > serialDigits) throw new ArgumentOutOfRangeException(nameof(serial));
        var body = extension + companyPrefix + serialText.PadLeft(serialDigits, '0');
        return body + CheckDigit(body);
    }

    public static char CheckDigit(string digits17)
    {
        var sum = 0;
        var weight = 3;
        for (var i = digits17.Length - 1; i >= 0; i--)
        {
            sum += (digits17[i] - '0') * weight;
            weight = weight == 3 ? 1 : 3;
        }
        return (char)('0' + (10 - sum % 10) % 10);
    }
}
