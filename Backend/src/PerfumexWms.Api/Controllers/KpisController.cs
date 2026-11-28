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

    public KpisController(IKpiEngineService kpiEngine) => _kpiEngine = kpiEngine;

    [HttpGet("summary")]
    public async Task<IActionResult> GetKpiSummary([FromQuery] Guid? warehouseId, [FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken ct) =>
        Ok(await _kpiEngine.CalculateKpisAsync(warehouseId, from, to, ct));
}
