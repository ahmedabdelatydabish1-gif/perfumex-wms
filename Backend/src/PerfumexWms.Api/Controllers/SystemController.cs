using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/system")]
[Microsoft.AspNetCore.Authorization.AllowAnonymous]
public sealed class SystemController(IWebHostEnvironment environment) : ControllerBase
{
    /// <summary>Basic information about the running API.</summary>
    [HttpGet("info")]
    public IActionResult Info() => Ok(new
    {
        name = "PERFUMEX WMS API",
        version = "1.0",
        environment = environment.EnvironmentName,
        serverTimeUtc = DateTime.UtcNow,
    });
}
