using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Quality;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/qc/authenticity"), Authorize(Policy = "FullSession")]
public sealed class AuthenticityController(IAuthenticityService authenticityService) : ControllerBase
{
    [HttpPost, HasPermission("Quality.Authenticity.Create")]
    public async Task<ActionResult<AuthenticityReviewDto>> Create([FromBody] CreateAuthenticityReviewRequest request, CancellationToken ct)
    {
        var result = await authenticityService.CreateReviewAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("check"), HasPermission("Quality.Authenticity.View")]
    public async Task<ActionResult<AuthenticityCheckDto>> Check([FromBody] AuthenticityCheckRequest request, CancellationToken ct)
        => Ok(await authenticityService.CheckAsync(request, ct));

    [HttpPost("documents"), HasPermission("Quality.Authenticity.Manage")]
    public async Task<ActionResult<AuthenticityReviewDto>> AddDocument([FromBody] AddAuthenticityDocRequest request, CancellationToken ct)
    {
        var result = await authenticityService.AddDocumentAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("evidence"), HasPermission("Quality.Authenticity.Manage")]
    public async Task<ActionResult<AuthenticityReviewDto>> AddEvidence([FromBody] AddAuthenticityEvidenceRequest request, CancellationToken ct)
    {
        var result = await authenticityService.AddEvidenceAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("status"), HasPermission("Quality.Authenticity.Approve")]
    public async Task<ActionResult<AuthenticityReviewDto>> UpdateStatus([FromBody] UpdateAuthenticityStatusRequest request, CancellationToken ct)
    {
        var result = await authenticityService.UpdateStatusAsync(request, ct);
        return Ok(result);
    }

    [HttpGet("{id:guid}"), HasPermission("Quality.Authenticity.View")]
    public async Task<ActionResult<AuthenticityReviewDto>> GetById(Guid id, CancellationToken ct)
    {
        var result = await authenticityService.GetReviewByIdAsync(id, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Quality.Authenticity.View")]
    public async Task<ActionResult<IReadOnlyList<AuthenticityReviewDto>>> GetAll([FromQuery] string? status, CancellationToken ct)
    {
        var result = await authenticityService.GetReviewsAsync(status, ct);
        return Ok(result);
    }
}
