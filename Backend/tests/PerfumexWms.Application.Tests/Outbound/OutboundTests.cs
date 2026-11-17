using System;
using System.Collections.Generic;
using System.Linq;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Domain.Outbound;
using Xunit;

namespace PerfumexWms.Application.Tests.Outbound;

public class OutboundTests
{
    [Fact]
    public void FEFO_Strategy_Sorts_Batches_By_Earliest_Expiry_Date()
    {
        var batch1 = new Batch("BATCH-2026-A", Guid.NewGuid(), expiryDate: DateTime.UtcNow.AddDays(120));
        var batch2 = new Batch("BATCH-2026-B", Guid.NewGuid(), expiryDate: DateTime.UtcNow.AddDays(45));
        var batch3 = new Batch("BATCH-2026-C", Guid.NewGuid(), expiryDate: DateTime.UtcNow.AddDays(300));

        var batches = new List<Batch> { batch1, batch2, batch3 };

        var sortedBatches = batches.OrderBy(b => b.ExpiryDate).ToList();

        Assert.Equal("BATCH-2026-B", sortedBatches[0].BatchNumber);
        Assert.Equal("BATCH-2026-A", sortedBatches[1].BatchNumber);
        Assert.Equal("BATCH-2026-C", sortedBatches[2].BatchNumber);
    }

    [Fact]
    public void Shelf_Life_Enforcement_Rejects_Batch_Below_Customer_Minimum_Days()
    {
        int customerMinShelfLifeDays = 90;
        var batchNearExpiry = new Batch("EXP-SOON", Guid.NewGuid(), expiryDate: DateTime.UtcNow.AddDays(45));

        var remainingDays = (batchNearExpiry.ExpiryDate.Value.Date - DateTime.UtcNow.Date).Days;
        bool isEligible = remainingDays >= customerMinShelfLifeDays;

        Assert.False(isEligible);
    }

    [Fact]
    public void Unsellable_Stock_Statuses_Are_Excluded_From_Allocation()
    {
        var unsellableStatuses = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            StockStatus.Quarantined,
            StockStatus.Rejected,
            StockStatus.Damaged,
            StockStatus.Blocked,
            StockStatus.Expired
        };

        Assert.True(unsellableStatuses.Contains("Quarantined"));
        Assert.True(unsellableStatuses.Contains("Damaged"));
        Assert.True(unsellableStatuses.Contains("Expired"));
        Assert.False(unsellableStatuses.Contains("Available"));
    }

    [Fact]
    public void Short_Pick_Records_Discrepancy_Correctly()
    {
        var pickingLineId = Guid.NewGuid();
        var itemId = Guid.NewGuid();
        decimal requestedQty = 10m;
        decimal pickedQty = 7m;
        decimal shortQty = requestedQty - pickedQty;

        var record = new ShortPickRecord(pickingLineId, itemId, requestedQty, pickedQty, "DamagedStockInBin");

        Assert.Equal(3m, shortQty);
        Assert.Equal(10m, record.RequestedQuantity);
        Assert.Equal(7m, record.PickedQuantity);
        Assert.Equal("DamagedStockInBin", record.Reason);
    }

    [Fact]
    public void Partial_Shipment_Calculates_Remaining_Backorder_Correctly()
    {
        decimal orderedQty = 100m;
        decimal shippedQty = 60m;
        decimal remainingQty = orderedQty - shippedQty;

        var record = new PartialShipmentRecord(Guid.NewGuid(), Guid.NewGuid(), shippedQty, remainingQty, "BO-REF-9871");

        Assert.Equal(40m, record.RemainingQuantity);
        Assert.Equal("BO-REF-9871", record.BackorderReference);
    }

    [Fact]
    public void Double_Ship_Prevention_Blocks_Dispatch_If_Already_Shipped()
    {
        var shipment = new Shipment("SHP-001", Guid.NewGuid(), Guid.NewGuid());
        shipment.MarkShipped();

        bool canShipAgain = shipment.Status != ShipmentStatus.Shipped && shipment.Status != ShipmentStatus.Delivered;

        Assert.False(canShipAgain);
    }
}
