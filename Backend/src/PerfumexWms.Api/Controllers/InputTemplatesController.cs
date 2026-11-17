using Asp.Versioning;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Templates;

namespace PerfumexWms.Api.Controllers;

/// <summary>
/// Input templates: /api/v1/input-templates. Private templates belong to their owner; shared ones are visible within the company.
/// Only the owner may change or delete a template. Covered by the fallback policy, so no permission applies.
/// </summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/input-templates")]
public sealed class InputTemplatesController(IInputTemplateService templates) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<InputTemplateDto>>> List([FromQuery] string? formType, CancellationToken cancellationToken)
    {
        return Ok(await templates.ListAsync(formType, cancellationToken));
    }

    [HttpPost]
    public async Task<ActionResult<InputTemplateDto>> Create([FromBody] CreateInputTemplateRequest request, CancellationToken cancellationToken)
    {
        var created = await templates.CreateAsync(request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<InputTemplateDto>> Update(Guid id, [FromBody] UpdateInputTemplateRequest request, CancellationToken cancellationToken)
    {
        return Ok(await templates.UpdateAsync(id, request, cancellationToken));
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await templates.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
