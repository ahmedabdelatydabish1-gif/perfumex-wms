using PerfumexWms.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Counting;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[HasPermission("CycleCount.View")]
[Route("api/v1/counting")]
public class CountingController : ControllerBase
{
    private readonly ICountingService _service;

    private readonly PerfumexWms.Application.Abstractions.ICurrentUser _user;
    private readonly Microsoft.AspNetCore.Authorization.IAuthorizationService _authorization;

    public CountingController(ICountingService service, PerfumexWms.Application.Abstractions.ICurrentUser user, Microsoft.AspNetCore.Authorization.IAuthorizationService authorization)
    {
        _service = service;
        _user = user;
        _authorization = authorization;
    }

    [HasPermission("CycleCount.Edit")]
    [HttpPost("cycle-counts")]
    public async Task<IActionResult> CreateCycleCount([FromBody] CreateCycleCountRequest req, CancellationToken ct)
    {
        // The answer is the sheet (blind when the count is blind); v1 returned the entity, whose graph failed to serialize (500).
        var count = await _service.CreateCycleCountAsync(req, ct);
        var sheet = await _service.GetSheetAsync(count.Id, mayReview: false, ct);
        return Ok(new { id = count.Id, sheet });
    }

    /// <summary>Records a count. The counter is the signed-in user (v1 took it from the body); the answer is the sheet line,
    /// which in a blind count does not show the system quantity (tasks20 T131).</summary>
    [HasPermission("CycleCount.Edit")]
    [HttpPost("record-count")]
    public async Task<IActionResult> RecordCount([FromBody] RecordCountBody req, CancellationToken ct)
    {
        if (_user.Id == Guid.Empty) return Unauthorized();
        var line = await _service.RecordCountAsync(new RecordCountRequest(req.CycleCountLineId, req.CountedQuantity, _user.Id), ct);
        var sheet = await _service.GetSheetAsync(line.CycleCountId, mayReview: false, ct);
        return Ok(sheet.Lines.First(l => l.LineId == line.Id));
    }

    /// <summary>The count sheet. Blind counts hide the system quantity until counting is submitted, and then show it only to reviewers.</summary>
    [HttpGet("cycle-counts/{id:guid}/sheet")]
    public async Task<IActionResult> Sheet(Guid id, CancellationToken ct)
    {
        var mayReview = (await _authorization.AuthorizeAsync(User, null, "Permission:Inventory.Approve")).Succeeded;
        return Ok(await _service.GetSheetAsync(id, mayReview, ct));
    }

    /// <summary>Ends counting: the differences become one adjustment that another person approves (tasks20 T131).</summary>
    [HasPermission("CycleCount.Edit")]
    [HttpPost("cycle-counts/{id:guid}/submit")]
    public async Task<IActionResult> Submit(Guid id, CancellationToken ct)
    {
        if (_user.Id == Guid.Empty) return Unauthorized();
        return Ok(await _service.SubmitAsync(id, _user.Id, ct));
    }

    [HasPermission("CycleCount.Edit")]
    [HttpPost("investigate")]
    public async Task<IActionResult> InvestigateVariance([FromBody] VarianceInvestigationRequest req, CancellationToken ct) =>
        Ok(await _service.InvestigateVarianceAsync(req, ct));

    [HasPermission("CycleCount.Edit")]
    [HttpPost("physical-inventory")]
    public async Task<IActionResult> StartPhysicalInventory([FromBody] CreatePhysicalInventoryRequest req, CancellationToken ct) =>
        Ok(await _service.StartPhysicalInventoryAsync(req, ct));

    /// <summary>The counts of a warehouse as summaries: v1 returned every line with its system quantity, which broke blind counts.</summary>
    [HttpGet("cycle-counts/{warehouseId:guid}")]
    public async Task<IActionResult> GetCycleCounts(Guid warehouseId, [FromServices] PerfumexWms.Infrastructure.Persistence.AppDbContext db, CancellationToken ct)
    {
        var counts = await _service.GetCycleCountsAsync(warehouseId, ct);
        var adjustmentIds = counts.Where(c => c.StockAdjustmentId != null).Select(c => c.StockAdjustmentId!.Value).ToList();
        var adjustments = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.ToDictionaryAsync(
            db.Set<PerfumexWms.Domain.Counting.StockAdjustment>().Where(a => adjustmentIds.Contains(a.Id)), a => a.Id, a => a.Status.ToString(), ct);
        return Ok(counts.OrderByDescending(c => c.ScheduledDate).Select(c => new CycleCountSummaryDto(c.Id, c.CountNumber, c.Status.ToString(), c.IsBlindCount,
            c.Lines.Count, c.Lines.Count(l => l.CountedQuantity.HasValue), c.StockAdjustmentId,
            c.StockAdjustmentId is { } a ? adjustments.GetValueOrDefault(a) : null, c.ScheduledDate)));
    }
}
