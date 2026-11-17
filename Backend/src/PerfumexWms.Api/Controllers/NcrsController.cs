using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Quality;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/qc/ncrs"), Authorize(Policy = "FullSession")]
public sealed class NcrsController(INcrService ncrService) : ControllerBase
{
    [HttpPost, HasPermission("Quality.NCR.Create")]
    public async Task<ActionResult<NonConformanceReportDto>> Create([FromBody] CreateNcrRequest request, CancellationToken ct)
    {
        var result = await ncrService.CreateNcrAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("actions"), HasPermission("Quality.NCR.Manage")]
    public async Task<ActionResult<NonConformanceReportDto>> AddAction([FromBody] AddNcrActionRequest request, CancellationToken ct)
    {
        var result = await ncrService.AddActionAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("close"), HasPermission("Quality.NCR.Close")]
    public async Task<ActionResult<NonConformanceReportDto>> Close([FromBody] CloseNcrRequest request, CancellationToken ct)
    {
        var result = await ncrService.CloseNcrAsync(request, ct);
        return Ok(result);
    }

    [HttpGet("{id:guid}"), HasPermission("Quality.NCR.View")]
    public async Task<ActionResult<NonConformanceReportDto>> GetById(Guid id, CancellationToken ct)
    {
        var result = await ncrService.GetNcrByIdAsync(id, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Quality.NCR.View")]
    public async Task<ActionResult<IReadOnlyList<NonConformanceReportDto>>> GetAll([FromQuery] string? status, CancellationToken ct)
    {
        var result = await ncrService.GetNcrsAsync(status, ct);
        return Ok(result);
    }
}
