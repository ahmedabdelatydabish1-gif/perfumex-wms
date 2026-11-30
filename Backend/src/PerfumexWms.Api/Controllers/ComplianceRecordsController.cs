using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Safety;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

/// <summary>Safety and compliance records (tasks20 T158).</summary>
[ApiController, Authorize(Policy = "FullSession")]
[Route("api/v1/safety/compliance-records")]
public sealed class ComplianceRecordsController(IComplianceRecordService records) : ControllerBase
{
    [HttpGet, HasPermission("Safety.View")]
    public async Task<ActionResult<IReadOnlyList<ComplianceRecordDto>>> List([FromQuery] Guid? warehouseId, [FromQuery] string? recordType,
        [FromQuery] bool overdueOnly = false, CancellationToken ct = default) =>
        Ok(await records.ListAsync(warehouseId, recordType, overdueOnly, ct));

    [HttpPost, HasPermission("Safety.Edit")]
    public async Task<ActionResult<ComplianceRecordDto>> Create([FromBody] CreateComplianceRecordRequest request, CancellationToken ct) =>
        Ok(await records.CreateAsync(request, ct));
}
