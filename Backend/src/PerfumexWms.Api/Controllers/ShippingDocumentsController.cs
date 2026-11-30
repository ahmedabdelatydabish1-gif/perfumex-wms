using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

/// <summary>Shipping document drafts (tasks20 T188, T189): prepared from the shipment, reviewed by another person.</summary>
[ApiController, Authorize(Policy = "FullSession")]
[Route("api/v1/shipments/{shipmentId:guid}/documents")]
public sealed class ShippingDocumentsController(IShippingDocumentService documents) : ControllerBase
{
    [HttpGet, HasPermission("Shipments.View")]
    public async Task<ActionResult<IReadOnlyList<ShippingDocumentDto>>> List(Guid shipmentId, CancellationToken ct) =>
        Ok(await documents.ListAsync(shipmentId, ct));

    [HttpPost, HasPermission("Shipments.Edit")]
    public async Task<ActionResult<ShippingDocumentDto>> Draft(Guid shipmentId, [FromBody] DraftShippingDocumentBody body, CancellationToken ct) =>
        Ok(await documents.DraftAsync(shipmentId, body.Kind, ct));

    [HttpPost("{documentId:guid}/review"), HasPermission("Shipments.Edit")]
    public async Task<ActionResult<ShippingDocumentDto>> Review(Guid shipmentId, Guid documentId, [FromBody] ReviewShippingDocumentBody body, CancellationToken ct) =>
        Ok(await documents.ReviewAsync(documentId, body.Note, ct));
}

public sealed record DraftShippingDocumentBody(string Kind);
public sealed record ReviewShippingDocumentBody(string Note);
