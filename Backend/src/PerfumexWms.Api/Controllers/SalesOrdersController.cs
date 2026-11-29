using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/sales-orders"), Authorize(Policy = "FullSession")]
public sealed class SalesOrdersController(ISalesOrderService salesOrderService) : ControllerBase
{
    [HttpPost, HasPermission("SalesOrders.Create")]
    public async Task<ActionResult<SalesOrderDto>> Create([FromBody] CreateSalesOrderRequest request, CancellationToken ct)
    {
        var result = await salesOrderService.CreateAsync(request, ct);
        return CreatedAtAction(nameof(GetById), new { id = result.Id }, result);
    }

    [HttpPost("import"), HasPermission("SalesOrders.Import")]
    public async Task<ActionResult<IReadOnlyCollection<ImportSalesOrderResultDto>>> ImportBatch(
        [FromBody] ImportSalesOrdersBatchRequest request,
        CancellationToken ct)
    {
        var results = await salesOrderService.ImportBatchAsync(request, ct);
        return Ok(results);
    }

    [HttpPost("import/single"), HasPermission("SalesOrders.Import")]
    public async Task<ActionResult<ImportSalesOrderResultDto>> ImportSingle(
        [FromBody] ImportSalesOrderRequest request,
        CancellationToken ct)
    {
        var result = await salesOrderService.ImportSingleAsync(request, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("SalesOrders.View")]
    public async Task<ActionResult<IReadOnlyCollection<SalesOrderDto>>> GetList(
        [FromQuery] Guid? customerId,
        [FromQuery] Guid? warehouseId,
        [FromQuery] string? status,
        [FromQuery] string? priority,
        [FromQuery] string? externalReference,
        [FromQuery] DateTimeOffset? fromDate,
        [FromQuery] DateTimeOffset? toDate,
        [FromQuery] string? searchTerm,
        CancellationToken ct)
    {
        var filter = new SalesOrderFilter(customerId, warehouseId, status, priority, externalReference, fromDate, toDate, searchTerm);
        var orders = await salesOrderService.GetListAsync(filter, ct);
        return Ok(orders);
    }

    [HttpGet("{id:guid}"), HasPermission("SalesOrders.View")]
    public async Task<ActionResult<SalesOrderDto>> GetById(Guid id, CancellationToken ct)
    {
        var order = await salesOrderService.GetByIdAsync(id, ct);
        return Ok(order);
    }

    [HttpPost("{id:guid}/confirm"), HasPermission("SalesOrders.Confirm")]
    public async Task<ActionResult<SalesOrderDto>> Confirm(Guid id, CancellationToken ct)
    {
        var order = await salesOrderService.ConfirmAsync(id, ct);
        return Ok(order);
    }

    /// <summary>Releases a credit hold with a reason and confirms the order (tasks20 T125). The audit trail keeps who, when and why.</summary>
    [HttpPost("{id:guid}/credit-release"), HasPermission("SalesOrders.CreditRelease")]
    public async Task<ActionResult<SalesOrderDto>> ReleaseCredit(Guid id, [FromBody] ReleaseCreditRequest request, [FromServices] PerfumexWms.Application.Abstractions.ICurrentUser user, CancellationToken ct)
    {
        // The person's user name (shown on the order); the audit trail keeps the user id as the actor.
        var who = User.FindFirst(System.Security.Claims.ClaimTypes.Name)?.Value ?? User.Identity?.Name ?? user.UserId;
        var order = await salesOrderService.ReleaseCreditAsync(id, who, request.Reason ?? string.Empty, ct);
        return Ok(order);
    }

    [HttpPost("{id:guid}/cancel"), HasPermission("SalesOrders.Cancel")]
    public async Task<ActionResult<SalesOrderDto>> Cancel(Guid id, [FromQuery] string reason, CancellationToken ct)
    {
        var order = await salesOrderService.CancelAsync(id, reason, ct);
        return Ok(order);
    }
}
