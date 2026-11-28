using PerfumexWms.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Labor;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Labor.View")]
[Route("api/v1/labor")]
public class LaborManagementController : ControllerBase
{
    private readonly ILaborManagementService _service;

    public LaborManagementController(ILaborManagementService service) => _service = service;

    [HasPermission("Labor.Edit")]
    [HttpPost("time-log")]
    public async Task<IActionResult> LogTime([FromBody] LogTaskTimeRequest req, CancellationToken ct) =>
        Ok(await _service.LogTaskTimeAsync(req, ct));

    [HasPermission("Labor.Edit")]
    [HttpPost("activity-event")]
    public async Task<IActionResult> RecordActivity([FromBody] RecordLaborEventRequest req, CancellationToken ct) =>
        Ok(await _service.RecordActivityEventAsync(req, ct));

    [HasPermission("Labor.Edit")]
    [HttpPost("reassign")]
    public async Task<IActionResult> Reassign([FromBody] WorkloadReassignmentRequest req, CancellationToken ct) =>
        Ok(await _service.ReassignWorkloadAsync(req, ct));

    [HttpGet("kpis/{userId:guid}")]
    public async Task<IActionResult> GetKpis(Guid userId, [FromQuery] DateTime start, [FromQuery] DateTime end, CancellationToken ct) =>
        Ok(await _service.CalculateEmployeeKpisAsync(userId, start, end, ct));
}
