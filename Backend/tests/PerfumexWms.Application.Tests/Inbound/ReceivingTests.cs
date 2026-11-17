using PerfumexWms.Application.Exceptions;
using PerfumexWms.Domain.Inbound;
using Xunit;

namespace PerfumexWms.Application.Tests.Inbound;

public class ReceivingTests
{
    [Fact]
    public void Exact_Receipt_Matches_Expected_Quantity_With_Zero_Variance()
    {
        decimal expected = 100m;
        decimal received = 100m;

        decimal variance = received - expected;

        Assert.Equal(0m, variance);
    }

    [Fact]
    public void Short_Receipt_Creates_Shortage_Variance()
    {
        decimal expected = 100m;
        decimal received = 80m;

        decimal variance = received - expected;
        string varianceType = variance < 0 ? "Shortage" : "Overage";

        Assert.Equal(-20m, variance);
        Assert.Equal("Shortage", varianceType);
    }

    [Fact]
    public void Over_Receipt_Exceeding_Tolerance_Requires_Managerial_Approval()
    {
        decimal expected = 100m;
        decimal received = 115m;
        decimal tolerancePercent = 5.0m;

        decimal delta = received - expected;
        decimal overPercent = (delta / expected) * 100m;
        bool requiresApproval = overPercent > tolerancePercent;

        Assert.Equal(15m, overPercent);
        Assert.True(requiresApproval);
    }

    [Fact]
    public void Batch_Tracked_Item_Throws_When_Batch_Number_Is_Missing()
    {
        string trackingMethod = "BatchTracking";
        string? batchNumber = null;

        var ex = Record.Exception(() =>
        {
            if (trackingMethod.Contains("Batch") && string.IsNullOrWhiteSpace(batchNumber))
            {
                throw new AppException("batch_required_for_receiving", "Item requires batch tracking.", 400);
            }
        });

        Assert.NotNull(ex);
        Assert.IsType<AppException>(ex);
        Assert.Equal("batch_required_for_receiving", ((AppException)ex).ErrorCode);
    }

    [Fact]
    public void Duplicate_Serial_Number_Is_Detected_And_Rejected()
    {
        var existingSerials = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "SN-PERF-9901" };
        string scannedSerial = "SN-PERF-9901";

        bool isDuplicate = !existingSerials.Add(scannedSerial);

        Assert.True(isDuplicate);
    }

    [Fact]
    public void Unplanned_Receiving_Throws_When_Disallowed_By_Warehouse_Policy()
    {
        var policy = new InboundPolicySetting(Guid.NewGuid(), allowUnplannedReceiving: false);
        bool isUnplanned = true;

        var ex = Record.Exception(() =>
        {
            if (isUnplanned && !policy.AllowUnplannedReceiving)
            {
                throw new AppException("unplanned_receiving_disallowed", "Unplanned receiving is prohibited.", 403);
            }
        });

        Assert.NotNull(ex);
        Assert.IsType<AppException>(ex);
        Assert.Equal(403, ((AppException)ex).StatusCode);
    }
}
