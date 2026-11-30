using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Vision;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

/// <summary>
/// CP-4 vision (tasks20 T164-T166). Events are written by the ai-service's svc-ai account (Vision.Events.Write); people read them with
/// Vision.Events.View. Cameras are registered by a manager (Warehouse.Edit).
/// </summary>
[ApiController, Authorize(Policy = "FullSession")]
[Route("api/v1/vision")]
public sealed class VisionController(IVisionService vision) : ControllerBase
{
    [HttpGet("cameras"), HasPermission(AiPermissions.VisionEventsView)]
    public async Task<ActionResult<IReadOnlyList<CameraDto>>> Cameras([FromQuery] Guid? warehouseId, CancellationToken ct) =>
        Ok(await vision.ListCamerasAsync(warehouseId, ct));

    [HttpPost("cameras"), HasPermission("Warehouse.Edit")]
    public async Task<ActionResult<CameraDto>> RegisterCamera([FromBody] RegisterCameraRequest request, CancellationToken ct) =>
        Ok(await vision.RegisterCameraAsync(request, ct));

    [HttpPost("events"), HasPermission(AiPermissions.VisionEventsWrite)]
    [RequestSizeLimit(4 * 1024 * 1024)]
    public async Task<ActionResult<VisionEventDto>> Ingest([FromBody] IngestVisionEventRequest request, CancellationToken ct) =>
        StatusCode(201, await vision.IngestAsync(request, ct));

    [HttpGet("events"), HasPermission(AiPermissions.VisionEventsView)]
    public async Task<ActionResult<IReadOnlyList<VisionEventDto>>> Events([FromQuery] Guid? warehouseId, [FromQuery] Guid? cameraId,
        [FromQuery] string? eventType, [FromQuery] string? reference, [FromQuery] bool openOnly = false, [FromQuery] int take = 100, CancellationToken ct = default) =>
        Ok(await vision.ListEventsAsync(new VisionEventFilter(warehouseId, cameraId, eventType, reference, openOnly, take), ct));

    /// <summary>A person resolves a mismatch (T168); the reason and the person are recorded.</summary>
    [HttpPost("events/{id:guid}/resolve"), HasPermission("Dispatch.Edit")]
    public async Task<ActionResult<VisionEventDto>> Resolve(Guid id, [FromBody] ResolveVisionEventBody body, CancellationToken ct) =>
        Ok(await vision.ResolveAsync(id, body.Resolution, ct));

    [HttpGet("evidence/{key}"), HasPermission(AiPermissions.VisionEventsView)]
    public async Task<IActionResult> Evidence(string key, CancellationToken ct)
    {
        var file = await vision.GetEvidenceAsync(key, ct);
        return file is { } f ? File(f.Content, f.ContentType) : NotFound();
    }
}

public sealed record ResolveVisionEventBody(string Resolution);
