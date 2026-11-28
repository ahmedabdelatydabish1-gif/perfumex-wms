using PerfumexWms.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Platform;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Search.View")]
[Route("api/v1/global-search")]
public class GlobalSearchController : ControllerBase
{
    private readonly IGlobalSearchService _service;

    public GlobalSearchController(IGlobalSearchService service) => _service = service;

    [HttpGet]
    public async Task<IActionResult> Search([FromQuery] string q, CancellationToken ct) =>
        Ok(await _service.SearchAsync(q, ct));
}
