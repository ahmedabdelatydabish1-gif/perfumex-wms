using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Abstractions;
using PerfumexWms.Application.Workflows;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/approvals")]
[HasPermission("Approval.View")]
public class ApprovalsController : ControllerBase
{
    private readonly IApprovalService _service;
    private readonly ICurrentUser _currentUser;

    public ApprovalsController(IApprovalService service, ICurrentUser currentUser)
    {
        _service = service;
        _currentUser = currentUser;
    }

    // The requester is always the signed-in user, whatever the body says.
    [HasPermission("Approval.Submit")]
    [HttpPost("request")]
    public async Task<IActionResult> SubmitRequest([FromBody] CreateApprovalRequestDto req, CancellationToken ct)
    {
        var userId = _currentUser.Id;
        if (userId == Guid.Empty) return Unauthorized();
        return Ok(await _service.SubmitApprovalRequestAsync(req with { RequesterUserId = userId }, ct));
    }

    // The approver is always the signed-in user, whatever the body says.
    [HasPermission("Approval.Approve")]
    [HttpPost("action")]
    public async Task<IActionResult> ProcessAction([FromBody] ProcessApprovalDto req, CancellationToken ct)
    {
        var userId = _currentUser.Id;
        if (userId == Guid.Empty) return Unauthorized();
        return Ok(await _service.ProcessApprovalActionAsync(req with { ApproverUserId = userId }, ct));
    }

    // Each user reads only their own inbox; the user id is no longer part of the route.
    [HttpGet("inbox")]
    public async Task<IActionResult> GetInbox(CancellationToken ct)
    {
        var userId = _currentUser.Id;
        if (userId == Guid.Empty) return Unauthorized();
        return Ok(await _service.GetApprovalInboxAsync(userId, ct));
    }
}
