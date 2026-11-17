using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Safety;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/safety-hse")]
public class SafetyHseController : ControllerBase
{
    private readonly ISafetyHseService _service;

    public SafetyHseController(ISafetyHseService service) => _service = service;

    [HttpPost("rules")]
    public async Task<IActionResult> CreateRule([FromBody] CreateHseRuleRequest req, CancellationToken ct) =>
        Ok(await _service.CreateHseRuleAsync(req, ct));

    [HttpPost("incidents")]
    public async Task<IActionResult> ReportIncident([FromBody] ReportSafetyIncidentRequest req, CancellationToken ct) =>
        Ok(await _service.ReportIncidentAsync(req, ct));

    [HttpGet("incidents")]
    public async Task<IActionResult> ListIncidents(CancellationToken ct) =>
        Ok(await _service.GetIncidentsAsync(ct));
}
