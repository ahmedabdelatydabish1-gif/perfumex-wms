using System.Text.Json;
using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Paging;
using PerfumexWms.Infrastructure.Ai;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

// The AI endpoints (docs/AI_HOOKUP.md CP-1, CP-2, CP-8). Names here are shared with the ai-service and the frontend.

/// <summary>
/// CP-1 tools. Login-only at the attribute level on purpose: each tool needs its own permission (the one of the screen it wraps),
/// checked per call by AiToolRunner, and the list shows only the tools the caller may run. Policy AiCaller also accepts a user's
/// short-lived AI token, which no other endpoint accepts.
/// </summary>
[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/ai-tools"), Authorize(Policy = "AiCaller")]
public sealed class AiToolsController(AiToolRunner runner) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<AiToolDescriptor>>> List() => Ok(await runner.ListAsync(User));

    [HttpPost("{tool}")]
    public async Task<ActionResult<AiToolResult>> Run(string tool, [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] JsonElement args, CancellationToken ct) =>
        Ok(await runner.RunAsync(tool, args, User, ct));
}

/// <summary>CP-2 cards: the AI (svc-ai) creates, people with Ai.Cards.View read, people with Ai.Cards.Decide decide.</summary>
[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/ai/cards"), Authorize(Policy = "FullSession")]
public sealed class AiCardsController(IAiCardService cards) : ControllerBase
{
    [HttpPost, HasPermission(AiPermissions.CardsCreate)]
    public async Task<ActionResult<AiCardDto>> Create([FromBody] CreateAiCardRequest request, CancellationToken ct)
    {
        var result = await cards.CreateAsync(request, ct);
        return result.Created ? StatusCode(StatusCodes.Status201Created, result.Card) : Ok(result.Card);
    }

    [HttpGet, HasPermission(AiPermissions.CardsView)]
    public async Task<ActionResult<PagedResult<AiCardDto>>> List([FromQuery] AiCardFilter filter, CancellationToken ct) =>
        Ok(await cards.ListAsync(filter, User, ct));

    [HttpGet("summary"), HasPermission(AiPermissions.CardsView)]
    public async Task<ActionResult<AiCardSummaryDto>> Summary([FromQuery] Guid? warehouseId, CancellationToken ct) =>
        Ok(await cards.SummaryAsync(warehouseId, ct));

    [HttpGet("{id:guid}"), HasPermission(AiPermissions.CardsView)]
    public async Task<ActionResult<AiCardDto>> Get(Guid id, CancellationToken ct) => Ok(await cards.GetAsync(id, User, ct));

    [HttpPost("{id:guid}/decide"), HasPermission(AiPermissions.CardsDecide)]
    public async Task<ActionResult<AiCardDto>> Decide(Guid id, [FromBody] DecideAiCardRequest request, CancellationToken ct) =>
        Ok(await cards.DecideAsync(id, request, User, ct));
}

/// <summary>
/// The agent jobs (morning-brief, replenishment-scan). The ai-service runs them as svc-ai and proposes through cards. Starting one
/// needs Ai.Cards.Decide: the people who act on the cards decide when to refresh them.
/// </summary>
[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/ai/jobs"), Authorize(Policy = "FullSession")]
public sealed class AiJobsController(IAiJobService jobs) : ControllerBase
{
    [HttpPost("{name}/run"), HasPermission(AiPermissions.CardsDecide)]
    public async Task<ActionResult<AiJobRunDto>> Run(string name, [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] RunAiJobRequest? request, CancellationToken ct) =>
        Ok(await jobs.RunAsync(name, request ?? new RunAiJobRequest(null), ct));
}

/// <summary>CP-6: the assistant on the fixed tools. It replaces v1's text-to-SQL endpoint (/api/v1/ai-assistant/query, removed).</summary>
[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/ai/assistant"), Authorize(Policy = "FullSession")]
public sealed class AiAssistantController(IAiAssistantService assistant) : ControllerBase
{
    [HttpPost("ask"), HasPermission(AiPermissions.AssistantUse)]
    public async Task<ActionResult<AiAskResultDto>> Ask([FromBody] AskAiAssistantRequest request, CancellationToken ct) =>
        Ok(await assistant.AskAsync(request, User, ct));
}

/// <summary>
/// CP-3 Extract: a document or message becomes a draft in the shape of the v1 create DTO; nothing is saved until a person
/// saves it. Saving needs the module's create permission too (Inbound.Create, SalesOrders.Create), checked in the service.
/// </summary>
[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/ai/extract"), Authorize(Policy = "FullSession")]
public sealed class AiExtractController(IAiExtractService extraction) : ControllerBase
{
    [HttpPost, HasPermission(AiPermissions.ExtractRun)]
    public async Task<ActionResult<AiExtractResultDto>> Extract([FromBody] RunAiExtractRequest request, CancellationToken ct) =>
        Ok(await extraction.ExtractAsync(request, User, ct));

    [HttpPost("save/asn"), HasPermission(AiPermissions.ExtractRun)]
    public async Task<ActionResult<AiDraftSavedDto>> SaveAsn([FromBody] SaveAsnDraftRequest request, CancellationToken ct) =>
        Ok(await extraction.SaveAsnAsync(request, User, ct));

    [HttpPost("save/sales-order"), HasPermission(AiPermissions.ExtractRun)]
    public async Task<ActionResult<AiDraftSavedDto>> SaveSalesOrder([FromBody] SaveSalesOrderDraftRequest request, CancellationToken ct) =>
        Ok(await extraction.SaveSalesOrderAsync(request, User, ct));
}

/// <summary>The authority policy: people with Ai.Cards.View read it; only Ai.Policy.Manage changes it, and HumanOnly rows never change.</summary>
[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/ai/policy"), Authorize(Policy = "FullSession")]
public sealed class AiPolicyController(IAiPolicyService policy) : ControllerBase
{
    [HttpGet, HasPermission(AiPermissions.CardsView)]
    public async Task<ActionResult<IReadOnlyList<AiPolicyEntryDto>>> Get(CancellationToken ct) => Ok(await policy.GetAsync(ct));

    [HttpPut, HasPermission(AiPermissions.PolicyManage)]
    public async Task<ActionResult<IReadOnlyList<AiPolicyEntryDto>>> Update([FromBody] UpdateAiPolicyRequest request, CancellationToken ct) =>
        Ok(await policy.UpdateAsync(request, ct));
}

/// <summary>
/// The AI flags for the signed-in user (which slots and pages to show). Login-only on purpose: it returns flags computed from the
/// caller's own permissions and no business data, and every user's frontend needs it to hide what they may not use.
/// </summary>
[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/ai/config"), Authorize(Policy = "FullSession")]
public sealed class AiConfigController(AiConfigService config) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<AiConfigDto>> Get() => Ok(await config.GetAsync(User));
}
