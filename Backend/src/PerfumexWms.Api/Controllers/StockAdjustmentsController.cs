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
    public async Task<IActionResult> Create([FromBody] CreateStockAdjustmentRequest req, CancellationToken ct) =>
        Ok(await _service.CreateStockAdjustmentAsync(req, ct));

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
