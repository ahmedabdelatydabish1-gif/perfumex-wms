using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Workflows;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/approvals")]
public class ApprovalsController : ControllerBase
{
    private readonly IApprovalService _service;

    public ApprovalsController(IApprovalService service) => _service = service;

    [HttpPost("request")]
    public async Task<IActionResult> SubmitRequest([FromBody] CreateApprovalRequestDto req, CancellationToken ct) =>
        Ok(await _service.SubmitApprovalRequestAsync(req, ct));

    [HttpPost("action")]
    public async Task<IActionResult> ProcessAction([FromBody] ProcessApprovalDto req, CancellationToken ct) =>
        Ok(await _service.ProcessApprovalActionAsync(req, ct));

    [HttpGet("inbox/{userId:guid}")]
    public async Task<IActionResult> GetInbox(Guid userId, CancellationToken ct) =>
        Ok(await _service.GetApprovalInboxAsync(userId, ct));
}
