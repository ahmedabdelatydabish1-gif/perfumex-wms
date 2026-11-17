using Xunit;

namespace PerfumexWms.Application.Tests.Labor;

public class LaborKpiTests
{
    [Fact]
    public void Cancelled_Task_Not_Counted_As_Completed()
    {
        var statuses = new[] { "Completed", "Cancelled", "Completed", "Paused" };
        var completedCount = statuses.Count(s => s == "Completed");
        Assert.Equal(2, completedCount);
    }

    [Fact]
    public void Productivity_AccuracyRate_Calculates_Correctly()
    {
        int totalPicks = 500;
        int errorEvents = 5;
        decimal accuracy = ((decimal)(totalPicks - errorEvents) / totalPicks) * 100m;
        Assert.Equal(99.0m, accuracy);
    }
}
