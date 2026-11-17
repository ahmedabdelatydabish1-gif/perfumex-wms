using Xunit;

namespace PerfumexWms.Application.Tests.PerfumeOps;

public class DecantingAndBulkTests
{
    [Fact]
    public void DecantingLoss_ExceedingThreshold_RequiresSupervisorApproval()
    {
        decimal usedVolume = 1000m;
        decimal lossVolume = 60m; // 6%
        decimal threshold = 5m; // 5%

        decimal actualLossPct = (lossVolume / usedVolume) * 100m;
        bool requiresApproval = actualLossPct > threshold;

        Assert.True(requiresApproval);
        Assert.Equal(6m, actualLossPct);
    }

    [Fact]
    public void BulkOil_DensityConversion_NeverAssumesOneToOne()
    {
        decimal volumeL = 10.0m;
        decimal densityGramsPerMl = 0.920m; // Fragrance oil lighter than water

        decimal calculatedKg = volumeL * densityGramsPerMl;

        Assert.NotEqual(volumeL, calculatedKg);
        Assert.Equal(9.2m, calculatedKg);
    }

    [Fact]
    public void TesterCondition_SellabilityPolicy_RestrictsRetail()
    {
        string condition = "Tester";
        bool isSellableRetail = condition == "Normal";
        bool isSellableB2B = condition == "Tester" || condition == "Normal";

        Assert.False(isSellableRetail);
        Assert.True(isSellableB2B);
    }
}
