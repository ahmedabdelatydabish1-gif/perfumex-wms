using Asp.Versioning;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Api.Idempotency;

namespace PerfumexWms.Api.Tests.Support;

[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/test-idempotent")]
[Microsoft.AspNetCore.Authorization.AllowAnonymous]
public sealed class IdempotencyTestController : ControllerBase
{
    private static int _nextId;

    [HttpPost("orders")]
    [Idempotent]
    public IActionResult CreateOrder([FromBody] ErrorTestController.TestBody body)
    {
        var id = Interlocked.Increment(ref _nextId);
        return StatusCode(StatusCodes.Status201Created, new { id, body.Name });
    }
}
