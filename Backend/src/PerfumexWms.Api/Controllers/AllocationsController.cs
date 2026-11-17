using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Domain.Outbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/allocations"), Authorize(Policy = "FullSession")]
public sealed class AllocationsController(IAllocationService allocationService) : ControllerBase
{
    [HttpGet("preview/{salesOrderId}"), HasPermission("Allocations.View")]
    public async Task<ActionResult<IReadOnlyCollection<AllocationPreviewItemDto>>> Preview(
        Guid salesOrderId,
        [FromQuery] AllocationStrategy? strategy,
        CancellationToken ct)
    {
        var result = await allocationService.PreviewAllocationAsync(salesOrderId, strategy, ct);
        return Ok(result);
    }

    [HttpPost, HasPermission("Allocations.Create")]
    public async Task<ActionResult<IReadOnlyCollection<AllocationDto>>> Allocate(
        [FromBody] AllocateSalesOrderRequest request,
        CancellationToken ct)
    {
        var result = await allocationService.AllocateOrderAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("override-batch"), HasPermission("Allocations.Edit")]
    public async Task<ActionResult<AllocationDto>> OverrideBatch(
        [FromBody] ManualBatchOverrideRequest request,
        CancellationToken ct)
    {
        var result = await allocationService.OverrideBatchAsync(request, ct);
        return Ok(result);
    }

    [HttpGet("by-order/{salesOrderId}"), HasPermission("Allocations.View")]
    public async Task<ActionResult<IReadOnlyCollection<AllocationDto>>> GetByOrder(
        Guid salesOrderId,
        CancellationToken ct)
    {
        var result = await allocationService.GetAllocationsByOrderAsync(salesOrderId, ct);
        return Ok(result);
    }

    [HttpPost("deallocate/{salesOrderId}"), HasPermission("Allocations.Delete")]
    public async Task<IActionResult> Deallocate(
        Guid salesOrderId,
        [FromQuery] string reason,
        CancellationToken ct)
    {
        await allocationService.DeallocateOrderAsync(salesOrderId, reason, ct);
        return NoContent();
    }

    [HttpPost("reservations"), HasPermission("Reservations.Create")]
    public async Task<ActionResult<ReservationDto>> ReserveStock(
        [FromBody] CreateReservationRequest request,
        CancellationToken ct)
    {
        var result = await allocationService.ReserveStockAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("reservations/{id}/cancel"), HasPermission("Reservations.Edit")]
    public async Task<ActionResult<ReservationDto>> CancelReservation(
        Guid id,
        [FromBody] CancelReservationRequest request,
        CancellationToken ct)
    {
        var result = await allocationService.CancelReservationAsync(id, request, ct);
        return Ok(result);
    }

    [HttpPost("reservations/expire-job"), HasPermission("Reservations.Edit")]
    public async Task<ActionResult<int>> RunExpireReservationsJob(CancellationToken ct)
    {
        var expiredCount = await allocationService.ExpireReservationsJobAsync(ct);
        return Ok(new { ExpiredReservations = expiredCount });
    }
}
