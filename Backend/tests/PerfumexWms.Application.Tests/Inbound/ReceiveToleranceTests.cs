using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Inbound;

/// <summary>tasks20 T141 (F10): a receipt against an ASN outside the tolerance, over or short, needs approval before the GRN posts.</summary>
public sealed class ReceiveToleranceTests
{
    [Theory]
    [InlineData(100, 105, 5, false)]
    [InlineData(100, 106, 5, true)]
    [InlineData(100, 95, 5, false)]
    [InlineData(100, 90, 5, true)]   // v1 let any shortage through
    [InlineData(100, 100, 0, false)]
    [InlineData(0, 10, 5, false)]    // nothing expected: no ASN line to compare with
    public void Outside_the_tolerance_either_way_needs_approval(decimal expected, decimal received, decimal tolerance, bool needs) =>
        Assert.Equal(needs, ReceivingService.NeedsVarianceApproval(expected, received, tolerance));
}
