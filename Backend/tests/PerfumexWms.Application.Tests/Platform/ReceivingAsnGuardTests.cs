using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Platform;

/// <summary>
/// Found in the gate run: every API start-up received the demo ASNs again and added their stock a second time. Two causes:
/// posting a GRN dropped the PO, invoice and delivery-note references it was given (so the seeder's check by PO never
/// matched), and a receiving session could start on an ASN that was already received.
/// </summary>
public class ReceivingAsnGuardTests
{
    [Fact]
    public async Task Posting_a_grn_keeps_its_po_invoice_and_delivery_note_references()
    {
        using var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var warehouseId = Guid.NewGuid();
        var asn = new Asn("ASN-T-1", Guid.NewGuid(), "PO-T-1", DateTime.UtcNow, warehouseId);
        var session = new ReceivingSession("REC-T-1", warehouseId, asn.Id);
        var grn = new Grn("GRN-T-1", warehouseId, asn.SupplierId, asn.Id, session.Id);
        grn.AddLine(new GrnLine(grn.Id, Guid.NewGuid(), 10, Guid.NewGuid(), destinationLocationId: Guid.NewGuid()));
        db.Asns.Add(asn);
        db.ReceivingSessions.Add(session);
        db.Grns.Add(grn);
        await db.SaveChangesAsync();

        var posted = await new ReceivingService(db, new FakePosting(), null!, null!)
            .PostGrnAsync(new PostGrnRequest(session.Id, "PO-T-1", "INV-T-1", "DN-T-1"));

        Assert.Equal("Posted", posted.PostingStatus);
        Assert.Equal("PO-T-1", posted.PoReference);
        Assert.Equal("INV-T-1", posted.InvoiceNumber);
        Assert.Equal("DN-T-1", posted.DeliveryNoteNumber);
        Assert.Equal("Completed", asn.Status);
    }

    [Theory]
    [InlineData("Completed", "asn_already_received")]
    [InlineData("Cancelled", "asn_cancelled")]
    public async Task A_receiving_session_cannot_start_on_a_received_or_cancelled_asn(string status, string code)
    {
        using var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var asn = new Asn("ASN-T-2", Guid.NewGuid(), "PO-T-2", DateTime.UtcNow, Guid.NewGuid());
        asn.TransitionStatus(status);
        db.Asns.Add(asn);
        await db.SaveChangesAsync();

        var error = await Assert.ThrowsAsync<AppException>(() => new ReceivingService(db, null!, null!, null!)
            .StartSessionAsync(new StartReceivingSessionRequest(asn.WarehouseId, AsnId: asn.Id)));

        Assert.Equal(code, error.Code);
        Assert.Equal(409, error.StatusCode);
        Assert.Empty(db.ReceivingSessions);
    }

    [Fact]
    public async Task A_receiving_session_starts_on_an_arrived_asn()
    {
        using var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var asn = new Asn("ASN-T-3", Guid.NewGuid(), "PO-T-3", DateTime.UtcNow, Guid.NewGuid());
        asn.TransitionStatus("Arrived");
        db.Asns.Add(asn);
        await db.SaveChangesAsync();

        var session = await new ReceivingService(db, null!, null!, null!)
            .StartSessionAsync(new StartReceivingSessionRequest(asn.WarehouseId, AsnId: asn.Id));

        Assert.Equal(asn.Id, session.AsnId);
    }

    private sealed class FakePosting : IStockPostingService
    {
        public Task<StockPostingResultDto> PostTransactionAsync(PostStockRequest request, CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();

        public Task<StockPostingResultDto> PostTransactionAsync(PostStockTransactionRequest request, CancellationToken cancellationToken = default) =>
            Task.FromResult(new StockPostingResultDto(Guid.NewGuid(), "TX-T-1", "Posted", request.Items.Count, request.Items.Count, DateTime.UtcNow));

        public Task<StockPostingResultDto> ReverseTransactionAsync(Guid transactionId, ReverseTransactionRequest request, CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();

        public Task<decimal> GetAvailableStockAsync(Guid warehouseId, Guid locationId, Guid itemId, Guid? variantId = null, Guid? batchId = null, CancellationToken cancellationToken = default) =>
            throw new NotSupportedException();
    }
}
