using PerfumexWms.Domain.MasterData;
using Xunit;

namespace PerfumexWms.Domain.Tests;

public class SupplierDocumentTests
{
    [Fact]
    public void Document_InitialState_IsPendingReview_AndActive()
    {
        var supplierId = Guid.NewGuid();
        var doc = new SupplierDocument(
            supplierId: supplierId,
            type: "AuthenticityCertificate",
            documentNumber: "CERT-2026-991",
            issueDate: new DateTime(2026, 1, 1),
            expiryDate: new DateTime(2027, 1, 1),
            attachmentUrl: "https://storage.perfumex.com/docs/cert-991.pdf");

        Assert.Equal("Pending", doc.ReviewStatus);
        Assert.True(doc.IsActive);
        Assert.Equal(1, doc.Version);
        Assert.Null(doc.ReviewedBy);
        Assert.Null(doc.ReviewedAt);
    }

    [Fact]
    public void Approve_UpdatesStatus_AndRecordsReviewer()
    {
        var doc = new SupplierDocument(Guid.NewGuid(), "CommercialRegister", "CR-1010-88");
        doc.Approve("compliance.manager@perfumex.com");

        Assert.Equal("Approved", doc.ReviewStatus);
        Assert.Equal("compliance.manager@perfumex.com", doc.ReviewedBy);
        Assert.NotNull(doc.ReviewedAt);
        Assert.Null(doc.RejectionReason);
    }

    [Fact]
    public void Approve_RequiresReviewer()
    {
        var doc = new SupplierDocument(Guid.NewGuid(), "TaxCertificate", "VAT-9920");
        Assert.Throws<ArgumentException>(() => doc.Approve(""));
    }

    [Fact]
    public void Reject_RequiresReviewer_AndReason()
    {
        var doc = new SupplierDocument(Guid.NewGuid(), "AgencyAgreement", "AGR-554");
        Assert.Throws<ArgumentException>(() => doc.Reject("reviewer@perfumex.com", ""));
        Assert.Throws<ArgumentException>(() => doc.Reject("", "Illegible scan"));

        doc.Reject("reviewer@perfumex.com", "Seal missing on page 2");
        Assert.Equal("Rejected", doc.ReviewStatus);
        Assert.Equal("Seal missing on page 2", doc.RejectionReason);
        Assert.Equal("reviewer@perfumex.com", doc.ReviewedBy);
    }

    [Fact]
    public void ExpiryDetection_CorrectlyFlags_ExpiredAndExpiringSoon()
    {
        var asOf = new DateTime(2026, 11, 17);
        var expiredDoc = new SupplierDocument(Guid.NewGuid(), "ISO9001", "ISO-1", null, new DateTime(2026, 10, 1));
        var expiringSoonDoc = new SupplierDocument(Guid.NewGuid(), "AgencyAgreement", "AGR-1", null, new DateTime(2026, 12, 5));
        var validDoc = new SupplierDocument(Guid.NewGuid(), "Contract", "CNT-1", null, new DateTime(2027, 11, 1));

        Assert.True(expiredDoc.IsExpired(asOf));
        Assert.False(expiredDoc.IsExpiringSoon(asOf, leadDays: 30));

        Assert.False(expiringSoonDoc.IsExpired(asOf));
        Assert.True(expiringSoonDoc.IsExpiringSoon(asOf, leadDays: 30));

        Assert.False(validDoc.IsExpired(asOf));
        Assert.False(validDoc.IsExpiringSoon(asOf, leadDays: 30));
    }
}
