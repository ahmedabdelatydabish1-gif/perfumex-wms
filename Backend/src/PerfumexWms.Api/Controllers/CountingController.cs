using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Counting;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/counting")]
public class CountingController : ControllerBase
{
    private readonly ICountingService _service;

    public CountingController(ICountingService service) => _service = service;

    [HttpPost("cycle-counts")]
    public async Task<IActionResult> CreateCycleCount([FromBody] CreateCycleCountRequest req, CancellationToken ct) =>
        Ok(await _service.CreateCycleCountAsync(req, ct));

    [HttpPost("record-count")]
    public async Task<IActionResult> RecordCount([FromBody] RecordCountRequest req, CancellationToken ct) =>
        Ok(await _service.RecordCountAsync(req, ct));

    [HttpPost("investigate")]
    public async Task<IActionResult> InvestigateVariance([FromBody] VarianceInvestigationRequest req, CancellationToken ct) =>
        Ok(await _service.InvestigateVarianceAsync(req, ct));

    [HttpPost("physical-inventory")]
    public async Task<IActionResult> StartPhysicalInventory([FromBody] CreatePhysicalInventoryRequest req, CancellationToken ct) =>
        Ok(await _service.StartPhysicalInventoryAsync(req, ct));

    [HttpGet("cycle-counts/{warehouseId:guid}")]
    public async Task<IActionResult> GetCycleCounts(Guid warehouseId, CancellationToken ct) =>
        Ok(await _service.GetCycleCountsAsync(warehouseId, ct));
}
