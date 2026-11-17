using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Counting;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/stock-adjustments")]
public class StockAdjustmentsController : ControllerBase
{
    private readonly ICountingService _service;

    public StockAdjustmentsController(ICountingService service) => _service = service;

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateStockAdjustmentRequest req, CancellationToken ct) =>
        Ok(await _service.CreateStockAdjustmentAsync(req, ct));

    [HttpPost("{id:guid}/approve")]
    public async Task<IActionResult> Approve(Guid id, [FromQuery] Guid approverUserId, CancellationToken ct) =>
        Ok(await _service.ApproveStockAdjustmentAsync(id, approverUserId, ct));

    [HttpPost("{id:guid}/post")]
    public async Task<IActionResult> PostToLedger(Guid id, CancellationToken ct) =>
        Ok(await _service.PostStockAdjustmentToLedgerAsync(id, ct));
}
