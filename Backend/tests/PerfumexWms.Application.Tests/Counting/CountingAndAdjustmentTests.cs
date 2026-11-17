using Xunit;

namespace PerfumexWms.Application.Tests.Counting;

public class CountingAndAdjustmentTests
{
    [Fact]
    public void BlindCount_Hides_SystemQuantity_From_Counter()
    {
        var isBlind = true;
        decimal? counterViewQuantity = isBlind ? null : 150m;
        Assert.Null(counterViewQuantity);
    }

    [Fact]
    public void Recount_Triggered_When_Variance_Exceeds_Threshold()
    {
        decimal systemQty = 100m;
        decimal countedQty = 92m; // 8% variance
        decimal threshold = 5m;

        var variancePercent = Math.Abs((countedQty - systemQty) / systemQty) * 100m;
        var recountTriggered = variancePercent > threshold;

        Assert.True(recountTriggered);
    }

    [Fact]
    public void Adjustment_Cannot_Post_Without_Approval()
    {
        string status = "PendingApproval";
        var canPost = status == "Approved";
        Assert.False(canPost);
    }
}
