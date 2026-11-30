using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Reports;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, Microsoft.AspNetCore.Authorization.Authorize(Policy = "FullSession")]
[Route("api/v1/report-schedules")]
public sealed class ReportSchedulesController(IReportScheduleService schedules) : ControllerBase
{
    [HttpGet, HasPermission("Report.View")]
    public async Task<ActionResult<IReadOnlyList<ReportScheduleDto>>> List(CancellationToken ct) => Ok(await schedules.ListAsync(ct));

    [HttpPost, HasPermission("Report.Schedule")]
    public async Task<ActionResult<ReportScheduleDto>> Create([FromBody] CreateReportScheduleRequest request, CancellationToken ct) =>
        Ok(await schedules.CreateAsync(request, ct));

    [HttpDelete("{id:guid}"), HasPermission("Report.Schedule")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken ct)
    {
        await schedules.DeactivateAsync(id, ct);
        return NoContent();
    }
}
