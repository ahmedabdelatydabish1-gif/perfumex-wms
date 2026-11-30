using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Tasks;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/transfers"), Authorize(Policy = "FullSession")]
public sealed class TransfersController(ITransferService transferService) : ControllerBase
{
    /// <summary>Stock on the road between warehouses (tasks20 T147).</summary>
    [HttpGet("in-transit"), HasPermission("Transfers.View")]
    public async Task<ActionResult<IReadOnlyList<InTransitStockDto>>> InTransit([FromQuery] Guid? warehouseId, CancellationToken ct) =>
        Ok(await transferService.GetInTransitStockAsync(warehouseId, ct));

    // Intra-Warehouse Relocation
    [HttpPost("relocate"), HasPermission("Inventory.Relocate")]
    public async Task<ActionResult<InternalTransferDto>> Relocate([FromBody] CreateInternalTransferRequest request, CancellationToken ct)
    {
        var result = await transferService.RelocateStockAsync(request, ct);
        return Ok(result);
    }

    [HttpGet("internal"), HasPermission("Inventory.Relocate")]
    public async Task<ActionResult<IReadOnlyList<InternalTransferDto>>> GetInternalTransfers([FromQuery] Guid warehouseId, CancellationToken ct)
    {
        var result = await transferService.GetInternalTransfersAsync(warehouseId, ct);
        return Ok(result);
    }

    // Inter-Warehouse Transfers
    [HttpPost("inter-warehouse"), HasPermission("Transfers.Create")]
    public async Task<ActionResult<InterWarehouseTransferDto>> CreateTransfer([FromBody] CreateInterWarehouseTransferRequest request, CancellationToken ct)
    {
        var result = await transferService.CreateTransferAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("inter-warehouse/{id:guid}/approve"), HasPermission("Transfers.Approve")]
    public async Task<ActionResult<InterWarehouseTransferDto>> Approve(Guid id, CancellationToken ct)
    {
        var result = await transferService.ApproveTransferAsync(id, ct);
        return Ok(result);
    }

    [HttpPost("inter-warehouse/{id:guid}/dispatch"), HasPermission("Transfers.Dispatch")]
    public async Task<ActionResult<InterWarehouseTransferDto>> Dispatch(Guid id, [FromQuery] string? carrier, [FromQuery] string? tracking, CancellationToken ct)
    {
        var result = await transferService.DispatchTransferAsync(id, carrier, tracking, ct);
        return Ok(result);
    }

    [HttpPost("inter-warehouse/receive-scan"), HasPermission("Transfers.Receive")]
    public async Task<ActionResult<InterWarehouseTransferDto>> ReceiveScan([FromBody] ReceiveTransferScanRequest request, CancellationToken ct)
    {
        var result = await transferService.ReceiveTransferLineAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("inter-warehouse/reconcile-variance"), HasPermission("Transfers.Reconcile")]
    public async Task<ActionResult<InterWarehouseTransferDto>> ReconcileVariance([FromBody] ReconcileVarianceRequest request, CancellationToken ct)
    {
        var result = await transferService.ReconcileVarianceAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("inter-warehouse/{id:guid}/close"), HasPermission("Transfers.Close")]
    public async Task<ActionResult<InterWarehouseTransferDto>> Close(Guid id, CancellationToken ct)
    {
        var result = await transferService.CloseTransferAsync(id, ct);
        return Ok(result);
    }

    [HttpGet("inter-warehouse/{id:guid}"), HasPermission("Transfers.View")]
    public async Task<ActionResult<InterWarehouseTransferDto>> GetById(Guid id, CancellationToken ct)
    {
        var result = await transferService.GetTransferByIdAsync(id, ct);
        return Ok(result);
    }

    [HttpGet("inter-warehouse"), HasPermission("Transfers.View")]
    public async Task<ActionResult<IReadOnlyList<InterWarehouseTransferDto>>> GetAll(
        [FromQuery] Guid? sourceWarehouseId,
        [FromQuery] Guid? destinationWarehouseId,
        [FromQuery] string? status,
        CancellationToken ct)
    {
        var result = await transferService.GetTransfersAsync(sourceWarehouseId, destinationWarehouseId, status, ct);
        return Ok(result);
    }
}
