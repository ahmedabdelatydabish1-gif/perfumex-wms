using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Counting;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/stock-adjustments")]
[HasPermission("Inventory.View")]
public class StockAdjustmentsController : ControllerBase
{
    private readonly ICountingService _service;
    private readonly ICurrentUser _currentUser;

    public StockAdjustmentsController(ICountingService service, ICurrentUser currentUser)
    {
        _service = service;
        _currentUser = currentUser;
    }

    [HasPermission("Inventory.Create")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateStockAdjustmentRequest req, CancellationToken ct)
    {
        // The requester is the signed-in user, never a value in the body (it decides who may approve).
        if (_currentUser.Id == Guid.Empty) return Unauthorized();
        return Ok(await _service.CreateStockAdjustmentAsync(req with { RequestedByUserId = _currentUser.Id }, ct));
    }

    /// <summary>Rejects an adjustment with a reason; a count it came from goes back for a recount (tasks20 T131).</summary>
    [HasPermission("Inventory.Approve")]
    [HttpPost("{id:guid}/reject")]
    public async Task<IActionResult> Reject(Guid id, [FromBody] RejectAdjustmentRequest body, CancellationToken ct)
    {
        if (_currentUser.Id == Guid.Empty) return Unauthorized();
        return Ok(await _service.RejectStockAdjustmentAsync(id, _currentUser.Id, body.Reason ?? string.Empty, ct));
    }

    // The approver is always the signed-in user; it is never taken from the query or the body.
    [HasPermission("Inventory.Approve")]
    [HttpPost("{id:guid}/approve")]
    public async Task<IActionResult> Approve(Guid id, CancellationToken ct)
    {
        var approverUserId = _currentUser.Id;
        if (approverUserId == Guid.Empty) return Unauthorized();
        return Ok(await _service.ApproveStockAdjustmentAsync(id, approverUserId, ct));
    }

    [HasPermission("Inventory.Execute")]
    [HttpPost("{id:guid}/post")]
    public async Task<IActionResult> PostToLedger(Guid id, CancellationToken ct) =>
        Ok(await _service.PostStockAdjustmentToLedgerAsync(id, ct));
}
