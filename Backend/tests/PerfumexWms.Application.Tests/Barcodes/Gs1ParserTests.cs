using FluentAssertions;
using PerfumexWms.Application.Barcodes;
using Xunit;

namespace PerfumexWms.Application.Tests.Barcodes;

/// <summary>tasks20 T110 (DataMatrix: GTIN, batch, expiry) and T111 (SSCC, EAN-13, malformed codes).</summary>
public sealed class Gs1ParserTests
{
    private const char GS = Gs1Parser.GroupSeparator;
    private static readonly DateOnly Today = new(2026, 11, 29);

    private static Gs1ParseResult Parse(string value) => Gs1Parser.Parse(value, Today);

    // T110: ten DataMatrix strings as scanners send them (symbology identifier, GS separators, any order).
    public static TheoryData<string, string, string?, string?, string?> DataMatrixSamples => new()
    {
        // value, gtin, batch, expiry (yyyy-MM-dd), serial
        { $"]d2010629104150021317270630{GS}10LOT42", "06291041500213", "LOT42", "2027-06-30", null },
        { $"]d20106291041500220102026A1{GS}17280131", "06291041500220", "2026A1", "2028-01-31", null },
        { $"]d2010629104150023717271200{GS}10B-77/X", "06291041500237", "B-77/X", "2027-12-31", null },
        { $"]d201062910415002441726093010OUD.2026{GS}21SN0001", "06291041500244", "OUD.2026", "2026-09-30", "SN0001" },
        { $"010629104150021310AMB01{GS}17290228", "06291041500213", "AMB01", "2029-02-28", null },
        { $"]d2010629104150022021X7Y8Z9{GS}10MSK-3{GS}17270415", "06291041500220", "MSK-3", "2027-04-15", "X7Y8Z9" },
        { $"]d20106291041500237{GS}1727033110L1", "06291041500237", "L1", "2027-03-31", null },
        { "(01)06291041500244(17)280515(10)ROSE_9", "06291041500244", "ROSE_9", "2028-05-15", null },
        { $"]d2010012345678901217301231{GS}10ABCDEFGHIJKLMNOPQRST", "00123456789012", "ABCDEFGHIJKLMNOPQRST", "2030-12-31", null },
        { $"]d201062910415002131127110110NOEXP", "06291041500213", "NOEXP", null, null },
    };

    [Theory]
    [MemberData(nameof(DataMatrixSamples))]
    public void Reads_gtin_batch_and_expiry_from_datamatrix(string value, string gtin, string? batch, string? expiry, string? serial)
    {
        var result = Parse(value);

        result.Errors.Should().BeEmpty();
        result.IsValid.Should().BeTrue();
        result.Kind.Should().Be(ScanKinds.Gs1);
        result.Gtin.Should().Be(gtin);
        result.Batch.Should().Be(batch);
        result.Expiry.Should().Be(expiry is null ? null : DateOnly.Parse(expiry));
        result.Serial.Should().Be(serial);
    }

    [Fact]
    public void Day_00_means_the_last_day_of_the_month()
    {
        Parse($"]d2010629104150021317280200{GS}10A").Expiry.Should().Be(new DateOnly(2028, 2, 29));
    }

    [Fact]
    public void Production_date_and_count_are_read()
    {
        var result = Parse($"]d20106291041500213112601151727011537120");
        result.ProductionDate.Should().Be(new DateOnly(2026, 1, 15));
        result.Expiry.Should().Be(new DateOnly(2027, 1, 15));
        result.Quantity.Should().Be(120);
    }

    [Theory]
    [InlineData("990101", 1999)] // more than 50 years ahead of 2026: past century
    [InlineData("760101", 2076)] // 50 years ahead: this century
    [InlineData("270101", 2027)]
    public void Century_follows_the_gs1_rule(string yymmdd, int year)
    {
        Gs1Parser.ReadDate(yymmdd, Today)!.Value.Year.Should().Be(year);
    }

    // T111: SSCC and EAN-13.
    [Fact]
    public void Reads_a_plain_sscc()
    {
        var result = Parse("306291040000001235");
        result.Kind.Should().Be(ScanKinds.Sscc);
        result.IsValid.Should().BeTrue();
        result.Sscc.Should().Be("306291040000001235");
    }

    [Fact]
    public void Reads_an_sscc_from_a_gs1_128_label()
    {
        var result = Parse($"]C100106291040000004560{GS}37 48".Replace(" ", ""));
        result.IsValid.Should().BeTrue();
        result.Sscc.Should().Be("106291040000004560");
        result.Quantity.Should().Be(48);

        Parse("(00)306291040000001235").Sscc.Should().Be("306291040000001235");
    }

    [Theory]
    [InlineData("6291041500244", "06291041500244")]
    [InlineData("6291041500251", "06291041500251")]
    [InlineData("06291041500213", "06291041500213")]
    public void Reads_a_plain_ean13_or_gtin14(string value, string gtin)
    {
        var result = Parse(value);
        result.Kind.Should().Be(ScanKinds.Gtin);
        result.IsValid.Should().BeTrue();
        result.Gtin.Should().Be(gtin);
    }

    [Theory]
    [InlineData("6291041500245", "scan.checkDigit", "01")] // EAN-13, last digit wrong
    [InlineData("306291040000001236", "scan.checkDigit", "00")] // SSCC, last digit wrong
    [InlineData("]d2010629104150021417270630", "scan.checkDigit", "01")] // GTIN in DataMatrix, last digit wrong
    [InlineData("]d201062910415002131727133110A", "scan.date", "17")] // month 13
    [InlineData("]d201062910415002131727023110A", "scan.date", "17")] // 31 February
    [InlineData("]d20106291041500213172706", "scan.length", "17")] // date cut short
    [InlineData("]d2010629104150021310ABCDEFGHIJKLMNOPQRSTU", "scan.length", "10")] // batch longer than 20
    [InlineData("]d2010629104150021310LOT#1", "scan.charset", "10")] // '#' is not in the GS1 character set
    [InlineData("]d2010629104150021399ABC", "scan.unknownAi", "99")] // identifier this reader does not know
    [InlineData("]d201062910415002130106291041500213", "scan.duplicateAi", "01")]
    [InlineData("(01)0629104150021(10)A", "scan.length", "01")] // 13 digits after (01)
    [InlineData("(01)06291041500213(17)27A630", "scan.notNumeric", "17")]
    public void Refuses_malformed_codes_with_the_reason(string value, string code, string ai)
    {
        var result = Parse(value);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(new Gs1Error(code, ai));
    }

    [Theory]
    [InlineData("SKU-OUD-100")]
    [InlineData("12345")]
    [InlineData("LOT-2026-X")]
    public void Other_codes_are_not_treated_as_gs1(string value)
    {
        var result = Parse(value);
        result.Kind.Should().Be(ScanKinds.Other);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().BeEmpty();
    }

    [Fact]
    public void Empty_scan_is_refused()
    {
        Parse("   ").Errors.Should().ContainSingle().Which.Code.Should().Be("scan.empty");
    }

    [Fact]
    public void Keyboard_wedge_separator_text_is_accepted()
    {
        Parse("010629104150021310LOT42<GS>17270630").Expiry.Should().Be(new DateOnly(2027, 6, 30));
    }
}
