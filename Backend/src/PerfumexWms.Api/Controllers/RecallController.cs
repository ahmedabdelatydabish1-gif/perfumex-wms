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

    /// <summary>Closes the recall with notes (a person; tasks20 T130). The notes may come in the body or, as in v1, in the query.</summary>
    [HasPermission("Recall.Edit")]
    [HttpPost("{id:guid}/close")]
    public async Task<IActionResult> Close(Guid id, [FromQuery] string? notes, [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] CloseRecallRequest? body, CancellationToken ct)
    {
        await _service.CloseRecallAsync(id, body?.Notes ?? notes ?? string.Empty, ct);
        return Ok();
    }

    [HttpGet]
    public async Task<IActionResult> List(CancellationToken ct) => Ok(await _service.ListAsync(ct));

    /// <summary>The recall as one record: batches, held stock by location, customers, and who did each step (tasks20 T130).</summary>
    [HttpGet("{id:guid}/report")]
    public async Task<IActionResult> Report(Guid id, CancellationToken ct) => Ok(await _service.GetReportAsync(id, ct));

    [HttpGet("{id:guid}/status")]
    public async Task<IActionResult> Status(Guid id, CancellationToken ct) =>
        Ok(await _service.GetStatusAsync(id, ct));
}
