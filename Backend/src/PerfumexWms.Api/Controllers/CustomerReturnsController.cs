using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Returns;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/customer-returns")]
public class CustomerReturnsController : ControllerBase
{
    private readonly IReturnsService _service;

    public CustomerReturnsController(IReturnsService service) => _service = service;

    [HttpPost("intake")]
    public async Task<IActionResult> Intake([FromBody] CustomerReturnIntakeRequest req, CancellationToken ct) =>
        Ok(await _service.IntakeCustomerReturnAsync(req, ct));

    [HttpPost("inspect")]
    public async Task<IActionResult> Inspect([FromBody] InspectReturnLineRequest req, CancellationToken ct)
    {
        await _service.InspectAndDisposeLineAsync(req, ct);
        return Ok();
    }

    [HttpPost("damage-reports")]
    public async Task<IActionResult> ReportDamage([FromBody] DamageReportRequest req, CancellationToken ct) =>
        Ok(await _service.ReportDamageAsync(req, ct));

    [HttpPost("write-offs")]
    public async Task<IActionResult> RequestWriteOff([FromBody] WriteOffRequest req, CancellationToken ct) =>
        Ok(await _service.RequestWriteOffAsync(req, ct));

    [HttpPost("write-offs/{id:guid}/approve")]
    public async Task<IActionResult> ApproveWriteOff(Guid id, CancellationToken ct)
    {
        await _service.ApproveWriteOffAsync(id, ct);
        return Ok();
    }

    [HttpGet("warehouse/{warehouseId:guid}")]
    public async Task<IActionResult> List(Guid warehouseId, CancellationToken ct) =>
        Ok(await _service.ListReturnsAsync(warehouseId, ct));
}
