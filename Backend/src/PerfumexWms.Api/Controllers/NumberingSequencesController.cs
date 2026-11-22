using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Application.Platform;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Authorize(Policy = "FullSession")]
[Route("api/v1/numbering-sequences")]
public class NumberingSequencesController : ControllerBase
{
    private readonly INumberingSequenceService _service;

    public NumberingSequencesController(INumberingSequenceService service) => _service = service;

    [HttpGet, HasPermission("Platform.View")]
    public async Task<IActionResult> GetAll(CancellationToken ct) =>
        Ok(await _service.GetAllSequencesAsync(ct));

    [HttpPost("next/{entityName}"), HasPermission("Platform.View")]
    public async Task<IActionResult> GetNext(string entityName, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(entityName) || entityName.Trim().Length > 64)
            return BadRequest(new { message = "Entity name must contain between 1 and 64 characters." });
        return Ok(new GenerateNumberResponse(await _service.GetNextNumberAsync(entityName, ct)));
    }
}
