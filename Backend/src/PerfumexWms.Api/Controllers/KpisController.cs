using PerfumexWms.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Reports;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Report.View")]
[Route("api/v1/kpis")]
public class KpisController : ControllerBase
{
    private readonly IKpiEngineService _kpiEngine;
    private readonly IBrdKpiService _brd;

    public KpisController(IKpiEngineService kpiEngine, IBrdKpiService brd)
    {
        _kpiEngine = kpiEngine;
        _brd = brd;
    }

    /// <summary>The ten BRD KPIs (tasks20 T151); default period is the last 30 days.</summary>
    [HttpGet("brd")]
    public async Task<IActionResult> GetBrdKpis([FromQuery] Guid? warehouseId, [FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken ct)
    {
        var end = to ?? DateTime.UtcNow;
        return Ok(await _brd.GetAsync(warehouseId, from ?? end.AddDays(-30), end, ct));
    }

    [HttpGet("summary")]
    public async Task<IActionResult> GetKpiSummary([FromQuery] Guid? warehouseId, [FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken ct) =>
        Ok(await _kpiEngine.CalculateKpisAsync(warehouseId, from, to, ct));
}
