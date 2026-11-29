using PerfumexWms.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Ai;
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

    private static readonly Dictionary<string, string> UploadTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".pdf"] = "application/pdf",
        [".txt"] = "text/plain",
        [".csv"] = "text/csv",
        [".eml"] = "message/rfc822",
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
    };

    /// <summary>
    /// Uploads a file (tasks20 T114): a supplier invoice or packing list for an ASN, a customer message for a sales order.
    /// At most 10 MB; PDF, TXT, CSV, EML, PNG or JPG. The file is stored outside the web root and only read back through
    /// the API. The content type comes from the extension, never from the browser.
    /// </summary>
    [HasPermission("Document.Edit")]
    [HttpPost("upload")]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<ActionResult<StoredDocumentFile>> Upload(IFormFile? file, [FromForm] string? documentType, [FromServices] IDocumentFileStore store, CancellationToken ct)
    {
        if (file is null || file.Length == 0) return BadRequest(new { error = "A file is required." });
        if (file.Length > 10 * 1024 * 1024) return BadRequest(new { error = "The file must not exceed 10 MB." });
        if (!UploadTypes.TryGetValue(Path.GetExtension(file.FileName), out var contentType))
            return BadRequest(new { error = "Allowed formats: PDF, TXT, CSV, EML, PNG, JPG." });
        var type = string.IsNullOrWhiteSpace(documentType) ? "Inbound" : documentType.Trim();
        if (type.Length > 50) return BadRequest(new { error = "The document type is too long." });
        var owner = Guid.TryParse(User.FindFirst("sub")?.Value, out var id) ? id : (Guid?)null;
        await using var stream = file.OpenReadStream();
        return Ok(await store.SaveAsync(stream, Path.GetFileName(file.FileName), contentType, type, owner, ct));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) =>
        Ok(await _service.GetDocumentAsync(id, ct));

    [HttpGet]
    public async Task<IActionResult> List([FromQuery] string? type, CancellationToken ct) =>
        Ok(await _service.ListDocumentsAsync(type, ct));
}
