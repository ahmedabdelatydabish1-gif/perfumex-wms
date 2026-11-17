using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Platform;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/numbering-sequences")]
public class NumberingSequencesController : ControllerBase
{
    private readonly INumberingSequenceService _service;

    public NumberingSequencesController(INumberingSequenceService service) => _service = service;

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken ct) =>
        Ok(await _service.GetAllSequencesAsync(ct));

    [HttpPost("next/{entityName}")]
    public async Task<IActionResult> GetNext(string entityName, CancellationToken ct) =>
        Ok(new GenerateNumberResponse(await _service.GetNextNumberAsync(entityName, ct)));
}
