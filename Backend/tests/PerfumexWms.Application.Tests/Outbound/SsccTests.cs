using PerfumexWms.Domain.Outbound;
using Xunit;

namespace PerfumexWms.Application.Tests.Outbound;

/// <summary>tasks20 T143 (F44): package SSCCs are 18 digits with a valid GS1 check digit.</summary>
public sealed class SsccTests
{
    [Fact]
    public void Builds_a_valid_sscc()
    {
        var sscc = Sscc.Build('0', "6290000", 1);
        Assert.Equal(18, sscc.Length);
        Assert.Equal("062900000000000016", sscc);
        Assert.True(PerfumexWms.Application.Barcodes.Gs1Parser.CheckDigitOk(sscc));
        Assert.True(PerfumexWms.Application.Barcodes.Gs1Parser.CheckDigitOk(Sscc.Build('3', "629104", 123456)));
    }

    [Fact]
    public void Refuses_a_serial_that_does_not_fit_and_a_bad_prefix()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => Sscc.Build('0', "6290000", 1_000_000_000));
        Assert.Throws<ArgumentException>(() => Sscc.Build('0', "62A", 1));
    }
}
