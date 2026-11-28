using PerfumexWms.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.PerfumeOps;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Decanting.View")]
[Route("api/v1/decanting")]
public class DecantingController : ControllerBase
{
    private readonly IDecantingService _service;

    public DecantingController(IDecantingService service) => _service = service;

    [HasPermission("Decanting.Edit")]
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateDecantingOrderRequest req, CancellationToken ct) =>
        Ok(await _service.CreateOrderAsync(req, ct));

    [HasPermission("Decanting.Edit")]
    [HttpPost("{id:guid}/reserve")]
    public async Task<IActionResult> Reserve(Guid id, CancellationToken ct) =>
        Ok(await _service.ReserveMaterialsAsync(id, ct));

    [HasPermission("Decanting.Edit")]
    [HttpPost("{id:guid}/execute")]
    public async Task<IActionResult> Execute(Guid id, [FromBody] RecordActualDecantingRequest req, CancellationToken ct) =>
        Ok(await _service.RecordExecutionAsync(id, req, ct));

    [HasPermission("Decanting.Approve")]
    [HttpPost("{id:guid}/qc-approve")]
    public async Task<IActionResult> QcApprove(Guid id, [FromBody] DecantingQcRequest req, CancellationToken ct) =>
        Ok(await _service.CompleteQcAndApproveAsync(id, req, isSupervisorApproval: true, ct));

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) =>
        Ok(await _service.GetByIdAsync(id, ct));

    [HttpGet("warehouse/{warehouseId:guid}")]
    public async Task<IActionResult> List(Guid warehouseId, CancellationToken ct) =>
        Ok(await _service.ListAsync(warehouseId, ct));
}
