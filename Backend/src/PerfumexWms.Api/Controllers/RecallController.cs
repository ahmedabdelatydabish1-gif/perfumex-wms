using PerfumexWms.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Returns;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Recall.View")]
[Route("api/v1/recalls")]
public class RecallController : ControllerBase
{
    private readonly IRecallService _service;

    public RecallController(IRecallService service) => _service = service;

    [HasPermission("Recall.Edit")]
    [HttpPost("initiate")]
    public async Task<IActionResult> Initiate([FromBody] InitiateRecallRequest req, CancellationToken ct) =>
        Ok(await _service.InitiateRecallAsync(req, ct));

    [HasPermission("Recall.Edit")]
    [HttpPost("{id:guid}/quarantine")]
    public async Task<IActionResult> Quarantine(Guid id, CancellationToken ct)
    {
        await _service.BlockAndQuarantineAsync(id, ct);
        return Ok();
    }

    [HasPermission("Recall.Edit")]
    [HttpPost("{id:guid}/notify")]
    public async Task<IActionResult> Notify(Guid id, CancellationToken ct)
    {
        await _service.NotifyRecipientsAsync(id, ct);
        return Ok();
    }

    [HasPermission("Recall.Edit")]
    [HttpPost("{id:guid}/close")]
    public async Task<IActionResult> Close(Guid id, [FromQuery] string notes, CancellationToken ct)
    {
        await _service.CloseRecallAsync(id, notes, ct);
        return Ok();
    }

    [HttpGet("{id:guid}/status")]
    public async Task<IActionResult> Status(Guid id, CancellationToken ct) =>
        Ok(await _service.GetStatusAsync(id, ct));
}
