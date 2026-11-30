using System.Text.Json;

namespace PerfumexWms.Application.Outbound;

/// <summary>Shipping documents as drafts a person reviews (tasks20 T188, T189).</summary>
public interface IShippingDocumentService
{
    Task<ShippingDocumentDto> DraftAsync(Guid shipmentId, string kind, CancellationToken ct = default);
    Task<IReadOnlyList<ShippingDocumentDto>> ListAsync(Guid shipmentId, CancellationToken ct = default);
    Task<ShippingDocumentDto> ReviewAsync(Guid documentId, string note, CancellationToken ct = default);
}

public sealed record ShippingDocumentFlagDto(string Code, string Sku, string Message);

public sealed record ShippingDocumentDto(Guid Id, Guid ShipmentId, string Kind, string Status, JsonElement Content, IReadOnlyList<ShippingDocumentFlagDto> Flags,
    string PreparedByUserId, string? ReviewedByUserId, DateTime? ReviewedAt, string? ReviewNote, DateTime CreatedAt);
