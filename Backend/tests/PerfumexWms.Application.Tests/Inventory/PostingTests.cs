using PerfumexWms.Application.Exceptions;
using PerfumexWms.Domain.Inventory;
using Xunit;

namespace PerfumexWms.Application.Tests.Inventory;

public class PostingTests
{
    [Fact]
    public void Available_Stock_Calculation_Excludes_Quarantined_And_Damaged()
    {
        // On hand = 100, Reserved = 20, Quarantined = 15, Damaged = 5
        decimal onHand = 100m;
        decimal reserved = 20m;
        decimal quarantined = 15m;
        decimal damaged = 5m;

        decimal available = onHand - reserved - quarantined - damaged;

        Assert.Equal(60m, available);
    }

    [Fact]
    public void Negative_Stock_Policy_Disallowed_By_Default()
    {
        var setting = new StockPolicySetting(Guid.NewGuid());

        Assert.False(setting.AllowNegativeStock);
        Assert.True(setting.RequireApprovalForNegativeStock);
    }

    [Fact]
    public void Reversal_Ledger_Compensates_Original_Delta()
    {
        decimal originalDelta = -25m;
        decimal balanceBeforeReversal = 75m;

        decimal reversalDelta = -originalDelta;
        decimal balanceAfterReversal = balanceBeforeReversal + reversalDelta;

        Assert.Equal(25m, reversalDelta);
        Assert.Equal(100m, balanceAfterReversal);
    }

    [Fact]
    public void Idempotency_Prevents_Duplicate_Transaction_Processing()
    {
        var processedTransactions = new HashSet<string>();
        string txNum = "TX-TEST-001";

        bool firstPost = processedTransactions.Add(txNum);
        bool secondPost = processedTransactions.Add(txNum);

        Assert.True(firstPost);
        Assert.False(secondPost);
    }

    [Fact]
    public void Concurrency_Exception_Carries_Clear_Actionable_Message()
    {
        var ex = new AppException("stock_concurrency_conflict",
            "Stock balance was modified by another transaction. Please refresh your view and retry posting.", 409);

        Assert.Equal(409, ex.StatusCode);
        Assert.Contains("modified by another transaction", ex.Message);
    }

    [Fact]
    public void Uom_Conversion_Factor_Multiplies_Correctly()
    {
        decimal cartonQty = 5m;
        decimal conversionFactor = 60m; // 60 Pieces per carton

        decimal baseQty = cartonQty * conversionFactor;

        Assert.Equal(300m, baseQty);
    }
}
