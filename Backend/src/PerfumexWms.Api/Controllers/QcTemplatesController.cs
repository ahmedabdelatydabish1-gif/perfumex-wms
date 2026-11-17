using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Quality;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/qc/templates"), Authorize(Policy = "FullSession")]
public sealed class QcTemplatesController(IQcTemplateService templateService) : ControllerBase
{
    [HttpPost, HasPermission("Quality.Templates.Manage")]
    public async Task<ActionResult<QcInspectionTemplateDto>> Create([FromBody] CreateTemplateRequest request, CancellationToken ct)
    {
        var result = await templateService.CreateTemplateAsync(request, ct);
        return Ok(result);
    }

    [HttpGet("{id:guid}"), HasPermission("Quality.Templates.View")]
    public async Task<ActionResult<QcInspectionTemplateDto>> GetById(Guid id, CancellationToken ct)
    {
        var result = await templateService.GetTemplateByIdAsync(id, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Quality.Templates.View")]
    public async Task<ActionResult<IReadOnlyList<QcInspectionTemplateDto>>> GetAll([FromQuery] string? targetType, CancellationToken ct)
    {
        var result = await templateService.GetTemplatesAsync(targetType, ct);
        return Ok(result);
    }

    [HttpPost("seed-defaults"), HasPermission("Quality.Templates.Manage")]
    public async Task<IActionResult> SeedDefaults(CancellationToken ct)
    {
        await templateService.SeedDefaultChecklistsAsync(ct);
        return NoContent();
    }
}
