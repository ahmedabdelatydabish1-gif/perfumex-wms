using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Quality;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/qc/inspections"), Authorize(Policy = "FullSession")]
public sealed class QcInspectionsController(IQcInspectionService inspectionService) : ControllerBase
{
    [HttpPost("from-grn"), HasPermission("Quality.Inspections.Create")]
    public async Task<ActionResult<QcInspectionDto>> CreateFromGrn([FromBody] CreateInspectionFromGrnRequest request, CancellationToken ct)
    {
        var result = await inspectionService.CreateInspectionFromGrnAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("record-results"), HasPermission("Quality.Inspections.Execute")]
    public async Task<ActionResult<QcInspectionDto>> RecordResults([FromBody] RecordInspectionResultsRequest request, CancellationToken ct)
    {
        var result = await inspectionService.RecordResultsAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/conditional-release"), HasPermission("Quality.Inspections.Approve")]
    public async Task<ActionResult<QcInspectionDto>> ConditionalRelease(Guid id, CancellationToken ct)
    {
        var result = await inspectionService.ApproveConditionalReleaseAsync(id, ct);
        return Ok(result);
    }

    [HttpGet("{id:guid}"), HasPermission("Quality.Inspections.View")]
    public async Task<ActionResult<QcInspectionDto>> GetById(Guid id, CancellationToken ct)
    {
        var result = await inspectionService.GetInspectionByIdAsync(id, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Quality.Inspections.View")]
    public async Task<ActionResult<IReadOnlyList<QcInspectionDto>>> GetAll([FromQuery] Guid? grnId, [FromQuery] string? outcome, CancellationToken ct)
    {
        var result = await inspectionService.GetInspectionsAsync(grnId, outcome, ct);
        return Ok(result);
    }
}
