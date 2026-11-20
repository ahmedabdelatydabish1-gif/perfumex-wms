using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Api.Ai;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

public sealed record AiQueryRequest(string? Question);

/// <summary>Read-only questions about warehouse data, answered by the AI assistant. Requires Report.View.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/ai-assistant")]
[Authorize(Policy = "FullSession")]
public sealed class AiAssistantController(AiAssistantService assistant) : ControllerBase
{
    [HttpPost("query"), HasPermission("Report.View")]
    public async Task<IActionResult> Query([FromBody] AiQueryRequest request, CancellationToken cancellationToken)
    {
        var question = request.Question?.Trim() ?? string.Empty;
        if (question.Length is < 2 or > 500)
            return BadRequest(new { message = "The question must be between 2 and 500 characters." });

        try
        {
            return Ok(await assistant.AskAsync(question, cancellationToken));
        }
        catch (AiAssistantException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }
}
