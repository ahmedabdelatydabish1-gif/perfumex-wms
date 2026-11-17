using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.PerfumeOps;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/bulk-oils")]
public class BulkOilsController : ControllerBase
{
    private readonly IBulkOilService _service;

    public BulkOilsController(IBulkOilService service) => _service = service;

    [HttpPost("containers/{id:guid}/withdraw")]
    public async Task<IActionResult> Withdraw(Guid id, [FromBody] BulkWithdrawalRequest req, CancellationToken ct) =>
        Ok(await _service.WithdrawStockAsync(id, req, ct));

    [HttpGet("containers/warehouse/{warehouseId:guid}")]
    public async Task<IActionResult> ListContainers(Guid warehouseId, CancellationToken ct) =>
        Ok(await _service.GetContainersAsync(warehouseId, ct));

    [HttpGet("sellability/{condition}")]
    public async Task<IActionResult> GetSellability(string condition, CancellationToken ct) =>
        Ok(await _service.GetSellabilityPolicyAsync(condition, ct));
}
