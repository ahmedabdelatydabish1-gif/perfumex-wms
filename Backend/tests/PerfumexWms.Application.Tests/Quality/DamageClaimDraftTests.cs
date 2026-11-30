using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Quality;

/// <summary>tasks20 T192 (F11): the damage description and supplier claim are drafted from the recorded damage only.</summary>
public sealed class DamageClaimDraftTests
{
    [Fact]
    public async Task The_claim_lists_each_damaged_line_from_the_receipt_and_nothing_else()
    {
        var options = new DbContextOptionsBuilder<PerfumexWms.Infrastructure.Persistence.AppDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        var db = new TestDbContext(options, new SystemCurrentUser());
        var pcs = new Uom("PCS", "Piece");
        var supplier = new Supplier("SUP-1", "Sharjah Flacon Industries");
        var item = new Item("BTL-50", "Bottle 50 ml", null, null, Guid.NewGuid(), null, null, Guid.NewGuid(), pcs.Id, Guid.NewGuid());
        var grn = new Grn("GRN-1", Guid.NewGuid(), supplier.Id, poReference: "PO-77", deliveryNoteNumber: "DN-9");
        db.AddRange(pcs, supplier, item, grn);
        await db.SaveChangesAsync();
        var service = new QualityInsightsService(db);

        await Assert.ThrowsAsync<AppException>(() => service.DraftDamageClaimAsync(grn.Id)); // no damage recorded: no claim

        db.ReceivingVariances.Add(new ReceivingVariance(grn.Id, item.Id, 100, 88, pcs.Id, "Damaged", 12, false, "broken necks"));
        db.ReceivingVariances.Add(new ReceivingVariance(grn.Id, item.Id, 100, 95, pcs.Id, "Shortage", 5, false, null));
        await db.SaveChangesAsync();
        var draft = await service.DraftDamageClaimAsync(grn.Id);

        Assert.Equal("Sharjah Flacon Industries", draft.SupplierName);
        var fact = Assert.Single(draft.Facts);
        Assert.Contains("BTL-50", fact);
        Assert.Contains("12 damaged", fact);
        Assert.Contains("broken necks", fact);
        Assert.Contains("PO-77", draft.ClaimText);
        Assert.Contains("DN-9", draft.ClaimText);
        Assert.DoesNotContain("Shortage", draft.ClaimText);
    }
}
