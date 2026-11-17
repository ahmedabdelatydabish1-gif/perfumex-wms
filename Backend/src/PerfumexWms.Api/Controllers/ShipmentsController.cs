using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/shipments"), Authorize(Policy = "FullSession")]
public sealed class ShipmentsController(IShipmentDispatchService shipmentService) : ControllerBase
{
    [HttpPost, HasPermission("Shipments.Create")]
    public async Task<ActionResult<ShipmentDto>> Create([FromBody] CreateShipmentRequest request, CancellationToken ct)
    {
        var result = await shipmentService.CreateShipmentAsync(request, ct);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpGet("{id}"), HasPermission("Shipments.View")]
    public async Task<ActionResult<ShipmentDto>> GetById(Guid id, CancellationToken ct)
    {
        var result = await shipmentService.GetShipmentByIdAsync(id, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Shipments.View")]
    public async Task<ActionResult<IReadOnlyCollection<ShipmentDto>>> GetList(
        [FromQuery] Guid warehouseId,
        [FromQuery] ShipmentStatus? status,
        CancellationToken ct)
    {
        var result = await shipmentService.GetShipmentsAsync(warehouseId, status, ct);
        return Ok(result);
    }

    [HttpPost("consolidate"), HasPermission("Shipments.Edit")]
    public async Task<ActionResult<ShipmentConsolidationDto>> Consolidate(
        [FromBody] ConsolidateShipmentsRequest request,
        CancellationToken ct)
    {
        var result = await shipmentService.ConsolidateShipmentsAsync(request, ct);
        return Ok(result);
    }
}
