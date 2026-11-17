using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Integration;
using PerfumexWms.Domain.Integration;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/integration")]
public class IntegrationController : ControllerBase
{
    private readonly IIntegrationService _service;

    public IntegrationController(IIntegrationService service) => _service = service;

    [HttpPost("inbound")]
    public async Task<IActionResult> Inbound([FromBody] InboundIntegrationMessageDto req, CancellationToken ct) =>
        Ok(await _service.ReceiveInboundMessageAsync(req, ct));

    [HttpPost("sensor")]
    public async Task<IActionResult> IngestSensor([FromBody] IngestSensorDataDto req, CancellationToken ct) =>
        Ok(await _service.IngestSensorReadingAsync(req, ct));

    [HttpPost("webhook/publish")]
    public async Task<IActionResult> PublishWebhook([FromBody] DispatchWebhookDto req, CancellationToken ct) =>
        Ok(await _service.PublishOutboundEventAsync(req, ct));

    [HttpPost("messages/{id:guid}/replay")]
    public async Task<IActionResult> Replay(Guid id, CancellationToken ct) =>
        Ok(await _service.ReplayMessageAsync(id, ct));

    [HttpGet("messages")]
    public async Task<IActionResult> ListMessages([FromQuery] MessageStatus? status, CancellationToken ct) =>
        Ok(await _service.GetMessagesAsync(status, ct));
}
