using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Integration;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

/// <summary>Webhook registration, list and a signed test delivery (tasks20 T159).</summary>
[ApiController, Microsoft.AspNetCore.Authorization.Authorize(Policy = "FullSession")]
[Route("api/v1/integration/webhooks")]
public sealed class WebhooksController(IWebhookService webhooks) : ControllerBase
{
    [HttpGet, HasPermission("Integration.View")]
    public async Task<ActionResult<IReadOnlyList<WebhookDto>>> List(CancellationToken ct) => Ok(await webhooks.ListAsync(ct));

    [HttpPost, HasPermission("Integration.Edit")]
    public async Task<ActionResult<WebhookCreatedDto>> Register([FromBody] RegisterWebhookRequest request, CancellationToken ct) =>
        Ok(await webhooks.RegisterAsync(request, ct));

    [HttpDelete("{id:guid}"), HasPermission("Integration.Edit")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken ct)
    {
        await webhooks.DeactivateAsync(id, ct);
        return NoContent();
    }

    [HttpPost("{id:guid}/test"), HasPermission("Integration.Edit")]
    public async Task<ActionResult<WebhookDeliveryDto>> Test(Guid id, CancellationToken ct) => Ok(await webhooks.TestAsync(id, ct));
}
