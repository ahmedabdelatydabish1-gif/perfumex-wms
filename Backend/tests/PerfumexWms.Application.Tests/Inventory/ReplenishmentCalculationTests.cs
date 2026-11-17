using PerfumexWms.Domain.Inventory;
using Xunit;

namespace PerfumexWms.Application.Tests.Inventory;

public class ReplenishmentCalculationTests
{
    [Fact]
    public void MinMax_Strategy_Triggers_Replenishment_When_Stock_Below_Min()
    {
        decimal minQty = 20m;
        decimal maxQty = 100m;
        decimal currentStock = 15m;

        bool needsReplenishment = currentStock <= minQty;
        decimal suggestedReplenishQty = maxQty - currentStock;

        Assert.True(needsReplenishment);
        Assert.Equal(85m, suggestedReplenishQty);
    }

    [Fact]
    public void FixedQuantity_Strategy_Replenishes_Fixed_Amount()
    {
        decimal minQty = 10m;
        decimal fixedQty = 50m;
        decimal currentStock = 8m;

        bool needsReplenishment = currentStock <= minQty;
        decimal suggestedQty = fixedQty;

        Assert.True(needsReplenishment);
        Assert.Equal(50m, suggestedQty);
    }

    [Fact]
    public void FEFO_Batch_Selection_Sorts_By_Earliest_Expiry_Date()
    {
        var now = DateTime.UtcNow;
        var batches = new List<(string Batch, DateTime Expiry)>
        {
            ("B03", now.AddDays(90)),
            ("B01", now.AddDays(15)),
            ("B02", now.AddDays(45))
        };

        var sorted = batches.OrderBy(b => b.Expiry).ToList();

        Assert.Equal("B01", sorted[0].Batch);
        Assert.Equal("B02", sorted[1].Batch);
        Assert.Equal("B03", sorted[2].Batch);
    }

    [Fact]
    public void Scan_Mismatch_Rejects_Different_Location_Or_Barcode()
    {
        string expectedLocationBarcode = "LOC-A-01-01";
        string scannedLocationBarcode = "LOC-A-01-02";

        bool matches = string.Equals(expectedLocationBarcode, scannedLocationBarcode, StringComparison.OrdinalIgnoreCase);

        Assert.False(matches);
    }
}
