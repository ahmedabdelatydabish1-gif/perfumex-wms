using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// Drafts the dangerous-goods declaration and the export packing list from the shipment's order (tasks20 T188). The UN number, class
/// and packing group are copied only from what a person recorded from the SDS (T173); a flammable item without them is left blank and
/// flagged for the specialist (T189, rule 5). Nothing is sent anywhere.
/// </summary>
public sealed class ShippingDocumentService(AppDbContext db, ICurrentUser user) : IShippingDocumentService
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<ShippingDocumentDto> DraftAsync(Guid shipmentId, string kind, CancellationToken ct = default)
    {
        if (!ShippingDocumentDraft.Kinds.Contains(kind))
            throw new AppException("document_kind", $"Known kinds: {string.Join(", ", ShippingDocumentDraft.Kinds)}.", 400);
        var shipment = await db.Shipments.AsNoTracking().Include(s => s.SalesOrder).ThenInclude(o => o!.Customer)
            .FirstOrDefaultAsync(s => s.Id == shipmentId, ct) ?? throw new NotFoundException("Shipment", shipmentId);
        var lines = await db.SalesOrderLines.AsNoTracking().Where(l => l.SalesOrderId == shipment.SalesOrderId).Include(l => l.Item)
            .OrderBy(l => l.LineNumber).ToListAsync(ct);
        var flags = new List<ShippingDocumentFlagDto>();
        object content;
        if (kind == "DangerousGoodsDeclaration")
        {
            var dgLines = new List<object>();
            foreach (var l in lines.Where(l => l.Item != null && (l.Item.IsFlammable || l.Item.UnNumber != null)))
            {
                var i = l.Item!;
                if (i.UnNumber == null || i.DgClass == null)
                    flags.Add(new("classification_missing", i.Sku,
                        "The safety data sheet data (UN number, class) is not recorded for this item. A dangerous-goods specialist completes it; the system does not classify."));
                dgLines.Add(new
                {
                    sku = i.Sku, name = i.NameEn, quantity = l.OrderedQuantity, netWeightKg = i.WeightKg * l.OrderedQuantity,
                    unNumber = i.UnNumber, dgClass = i.DgClass, packingGroup = i.PackingGroup, sdsDocumentId = i.SdsDocumentId,
                    source = i.UnNumber == null ? null : "SDS recorded by a person",
                });
            }
            if (dgLines.Count == 0)
                flags.Add(new("no_dangerous_goods_recorded", "-", "No item of this order is marked flammable or has SDS data; a specialist confirms none is dangerous."));
            content = new
            {
                title = "Dangerous goods declaration (draft)", shipment = shipment.ShipmentNumber, order = shipment.SalesOrder?.OrderNumber,
                consignee = shipment.SalesOrder?.Customer?.NameEn, carrier = shipment.Carrier, lines = dgLines,
                note = "Draft for review. Classifications come only from the safety data sheets; blank means not given.",
            };
        }
        else
        {
            content = new
            {
                title = "Export packing list (draft)", shipment = shipment.ShipmentNumber, order = shipment.SalesOrder?.OrderNumber,
                consignee = shipment.SalesOrder?.Customer?.NameEn, destination = shipment.DestinationAddress, packages = shipment.TotalPackages,
                grossWeightKg = shipment.TotalWeight,
                lines = lines.Select(l => new { sku = l.Item?.Sku, name = l.Item?.NameEn, quantity = l.OrderedQuantity, unNumber = l.Item?.UnNumber }),
                note = "Draft for review. HS codes and the export declaration are not built.",
            };
            if (lines.Any(l => l.Item is { IsFlammable: true, UnNumber: null }))
                flags.AddRange(lines.Where(l => l.Item is { IsFlammable: true, UnNumber: null })
                    .Select(l => new ShippingDocumentFlagDto("classification_missing", l.Item!.Sku, "Flammable item without SDS data: a specialist completes it.")));
        }
        var draft = new ShippingDocumentDraft(shipmentId, kind, JsonSerializer.Serialize(content, Json), JsonSerializer.Serialize(flags, Json), flags.Count, user.UserId);
        db.ShippingDocumentDrafts.Add(draft);
        await db.SaveChangesAsync(ct);
        return ToDto(draft);
    }

    public async Task<IReadOnlyList<ShippingDocumentDto>> ListAsync(Guid shipmentId, CancellationToken ct = default) =>
        (await db.ShippingDocumentDrafts.AsNoTracking().Where(d => d.ShipmentId == shipmentId).OrderByDescending(d => d.CreatedAt).ToListAsync(ct))
        .Select(ToDto).ToList();

    public async Task<ShippingDocumentDto> ReviewAsync(Guid documentId, string note, CancellationToken ct = default)
    {
        var d = await db.ShippingDocumentDrafts.FirstOrDefaultAsync(x => x.Id == documentId, ct) ?? throw new NotFoundException("ShippingDocument", documentId);
        if (d.FlagCount > 0)
            throw new AppException("document_has_flags", "A specialist must complete the classification from the SDS and draft it again.", 409);
        try { d.MarkReviewed(user.UserId, note?.Trim() ?? string.Empty); }
        catch (InvalidOperationException ex) { throw new AppException("document_review", ex.Message, 409); }
        await db.SaveChangesAsync(ct);
        return ToDto(d);
    }

    private static ShippingDocumentDto ToDto(ShippingDocumentDraft d) =>
        new(d.Id, d.ShipmentId, d.Kind, d.Status, JsonDocument.Parse(d.ContentJson).RootElement.Clone(),
            JsonSerializer.Deserialize<List<ShippingDocumentFlagDto>>(d.FlagsJson, Json) ?? [], d.PreparedByUserId, d.ReviewedByUserId, d.ReviewedAt,
            d.ReviewNote, d.CreatedAt);
}
