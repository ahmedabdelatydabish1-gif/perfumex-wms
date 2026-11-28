using PerfumexWms.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Documents;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("Document.View")]
[Route("api/v1/documents")]
public class DocumentsController : ControllerBase
{
    private readonly IDocumentService _service;

    public DocumentsController(IDocumentService service) => _service = service;

    [HasPermission("Document.Edit")]
    [HttpPost]
    public async Task<IActionResult> Register([FromBody] RegisterDocumentDto req, CancellationToken ct) =>
        Ok(await _service.RegisterDocumentAsync(req, ct));

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) =>
        Ok(await _service.GetDocumentAsync(id, ct));

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? type, CancellationToken ct) =>
        Ok(await _service.ListDocumentsAsync(type, ct));
}
