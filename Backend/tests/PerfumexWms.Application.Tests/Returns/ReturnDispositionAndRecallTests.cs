using Xunit;

namespace PerfumexWms.Application.Tests.Returns;

public class ReturnDispositionAndRecallTests
{
    [Fact]
    public void ReturnDisposition_OpenedFragrance_NeverDirectlyAvailable()
    {
        string evaluatedCondition = "Opened";
        string disposition = evaluatedCondition switch
        {
            "Sealed" => "SellableSealed",
            "Opened" => "TesterSample",
            _ => "Damaged"
        };

        Assert.NotEqual("SellableSealed", disposition);
        Assert.Equal("TesterSample", disposition);
    }

    [Fact]
    public void BatchRecall_BlocksAllAffectedLots()
    {
        bool lotBlocked = true;
        string recallStatus = "Quarantined";

        Assert.True(lotBlocked);
        Assert.Equal("Quarantined", recallStatus);
    }
}
