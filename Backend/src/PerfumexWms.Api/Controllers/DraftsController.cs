using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Drafts;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Api.Controllers;

/// <summary>
/// The caller's own unsaved form data: /api/v1/drafts. Covered by the fallback policy (authenticated, MFA complete);
/// every call is limited to the caller's drafts, so no permission applies.
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/drafts")]
public sealed class DraftsController(IDraftService drafts) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<DraftDto>>> List(CancellationToken cancellationToken)
    {
        return Ok(await drafts.ListAsync(cancellationToken));
    }

    [HttpGet("{formType}")]
    public async Task<ActionResult<DraftDto>> Get(string formType, CancellationToken cancellationToken)
    {
        var draft = await drafts.GetAsync(formType, cancellationToken);
        if (draft is null)
        {
            throw new AppException("draft_not_found", MessageKeys.DraftNotFound, 404);
        }

        return Ok(draft);
    }

    [HttpPut("{formType}")]
    public async Task<ActionResult<DraftDto>> Save(string formType, [FromBody] SaveDraftBody body, CancellationToken cancellationToken)
    {
        return Ok(await drafts.SaveAsync(formType, body.PayloadJson ?? string.Empty, cancellationToken));
    }

    [HttpDelete("{formType}")]
    public async Task<IActionResult> Delete(string formType, CancellationToken cancellationToken)
    {
        if (!await drafts.DeleteAsync(formType, cancellationToken))
        {
            throw new AppException("draft_not_found", MessageKeys.DraftNotFound, 404);
        }

        return NoContent();
    }
}

public sealed record SaveDraftBody(string? PayloadJson);
