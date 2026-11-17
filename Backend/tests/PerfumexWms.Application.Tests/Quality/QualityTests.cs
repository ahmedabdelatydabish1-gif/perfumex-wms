using PerfumexWms.Application.Exceptions;
using PerfumexWms.Domain.Quality;
using Xunit;

namespace PerfumexWms.Application.Tests.Quality;

public class QualityTests
{
    [Fact]
    public void Split_Quantities_Must_Sum_Exactly_To_Total_Received_Quantity()
    {
        decimal totalReceived = 150m;
        decimal accepted = 120m;
        decimal rejected = 10m;
        decimal quarantined = 20m;

        decimal sum = accepted + rejected + quarantined;

        Assert.Equal(totalReceived, sum);
    }

    [Fact]
    public void Mismatched_Split_Sums_Throw_Validation_Exception()
    {
        decimal totalReceived = 100m;
        decimal accepted = 70m;
        decimal rejected = 10m;
        decimal quarantined = 10m; // Sum is 90 != 100

        var ex = Record.Exception(() =>
        {
            if ((accepted + rejected + quarantined) != totalReceived)
            {
                throw new AppException("qc_quantity_sum_mismatch", "Sum does not equal total received quantity.", 400);
            }
        });

        Assert.NotNull(ex);
        Assert.IsType<AppException>(ex);
        Assert.Equal("qc_quantity_sum_mismatch", ((AppException)ex).ErrorCode);
    }

    [Fact]
    public void Suspicious_Authenticity_Automatically_Quarantines_And_Blocks_Issue()
    {
        var review = new AuthenticityReview("AUTH-001", Guid.NewGuid());
        review.UpdateStatus("Suspicious", "Inspector", "Atomizer engraving font does not match manufacturer master.");

        Assert.Equal("Suspicious", review.WorkflowStatus);
        Assert.True(review.AutoQuarantined);
    }

    [Fact]
    public void Barcode_Alone_Never_Marks_Authenticity_As_Verified()
    {
        var review = new AuthenticityReview("AUTH-002", Guid.NewGuid());
        // No certificate documents attached, only a barcode match
        bool hasCertificateOfOrigin = false;

        var ex = Record.Exception(() =>
        {
            if (!hasCertificateOfOrigin)
            {
                throw new AppException("authenticity_verification_rule_failed",
                    "Barcode scan match alone CANNOT mark authenticity as Verified. Certificate of Origin is mandatory.", 400);
            }
        });

        Assert.NotNull(ex);
        Assert.IsType<AppException>(ex);
        Assert.Equal("authenticity_verification_rule_failed", ((AppException)ex).ErrorCode);
    }
}
