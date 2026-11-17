using System.ComponentModel.DataAnnotations;
using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Localization;

namespace PerfumexWms.Api.Tests.Support;

/// <summary>Test-only endpoints that raise each kind of error.</summary>
[ApiController]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/test-errors")]
[Microsoft.AspNetCore.Authorization.AllowAnonymous]
public sealed class ErrorTestController : ControllerBase
{
    [HttpGet("not-found")]
    public IActionResult NotFoundError() => throw new NotFoundException("Item", Guid.Empty);

    [HttpGet("validation")]
    public IActionResult ValidationError() =>
        throw new ValidationAppException([new FieldError("name", "validation.required", MessageKeys.Required)]);

    [HttpGet("concurrency")]
    public IActionResult ConcurrencyError() => throw new ConcurrencyConflictException();

    [HttpPost("body")]
    public IActionResult ValidatedBody([FromBody] TestBody body) => Ok(new { body.Name });

    [HttpGet("unexpected")]
    public IActionResult UnexpectedError() => throw new InvalidOperationException("secret internal detail");

    public sealed class TestBody
    {
        [Required]
        public string? Name { get; set; }
    }
}
