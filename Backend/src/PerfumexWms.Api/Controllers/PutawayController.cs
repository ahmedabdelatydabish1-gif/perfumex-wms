using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Tasks;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/putaway"), Authorize(Policy = "FullSession")]
public sealed class PutawayController(IPutawayService putawayService) : ControllerBase
{
    [HttpPost("from-qc/{qcInspectionId:guid}"), HasPermission("Putaway.Generate")]
    public async Task<ActionResult<PutawayTaskDto>> GenerateFromQc(Guid qcInspectionId, CancellationToken ct)
    {
        var result = await putawayService.GeneratePutawayTaskFromQcAsync(qcInspectionId, ct);
        return Ok(result);
    }

    [HttpPost("from-grn/{grnId:guid}/lines/{grnLineId:guid}"), HasPermission("Putaway.Generate")]
    public async Task<ActionResult<PutawayTaskDto>> GenerateFromGrn(Guid grnId, Guid grnLineId, CancellationToken ct)
    {
        var result = await putawayService.GeneratePutawayTaskFromGrnAsync(grnId, grnLineId, ct);
        return Ok(result);
    }

    [HttpPost("execute-scan"), HasPermission("Putaway.Execute")]
    public async Task<ActionResult<PutawayTaskDto>> ExecuteScan([FromBody] ExecutePutawayScanRequest request, CancellationToken ct)
    {
        var result = await putawayService.ExecutePutawayScanAsync(request, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Putaway.View")]
    public async Task<ActionResult<IReadOnlyList<PutawayTaskDto>>> GetAll([FromQuery] Guid? warehouseId, [FromQuery] string? status, CancellationToken ct)
    {
        var result = await putawayService.GetPutawayTasksAsync(warehouseId ?? Guid.Empty, status, ct);
        return Ok(result);
    }
}
