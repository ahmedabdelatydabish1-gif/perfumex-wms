using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Inventory;
using PerfumexWms.Domain.Inventory;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/stock"), Authorize(Policy = "FullSession")]
public sealed class StockPostingController(
    AppDbContext db,
    IStockPostingService postingService) : ControllerBase
{
    [HttpPost("post"), HasPermission("Inventory.Post")]
    public async Task<ActionResult<StockPostingResultDto>> PostTransaction([FromBody] PostStockRequest request, CancellationToken ct)
    {
        var result = await postingService.PostTransactionAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("reverse/{transactionId:guid}"), HasPermission("Inventory.Reverse")]
    public async Task<ActionResult<StockPostingResultDto>> ReverseTransaction(Guid transactionId, [FromBody] ReverseTransactionRequest request, CancellationToken ct)
    {
        var result = await postingService.ReverseTransactionAsync(transactionId, request, ct);
        return Ok(result);
    }

    [HttpGet("available"), HasPermission("Inventory.View")]
    public async Task<ActionResult<decimal>> GetAvailableStock(
        [FromQuery] Guid warehouseId,
        [FromQuery] Guid locationId,
        [FromQuery] Guid itemId,
        [FromQuery] Guid? variantId,
        [FromQuery] Guid? batchId,
        CancellationToken ct)
    {
        var qty = await postingService.GetAvailableStockAsync(warehouseId, locationId, itemId, variantId, batchId, ct);
        return Ok(new { availableQuantity = qty });
    }

    [HttpGet("policy"), HasPermission("Inventory.View")]
    public async Task<IActionResult> GetPolicy([FromQuery] Guid? warehouseId, CancellationToken ct)
    {
        var p = await db.StockPolicySettings.AsNoTracking().FirstOrDefaultAsync(x => x.WarehouseId == warehouseId || x.WarehouseId == null, ct);
        return Ok(p ?? new StockPolicySetting(warehouseId));
    }

    [HttpPut("policy"), HasPermission("Inventory.Admin")]
    public async Task<IActionResult> UpdatePolicy([FromBody] StockPolicySetting setting, CancellationToken ct)
    {
        var existing = await db.StockPolicySettings.FirstOrDefaultAsync(x => x.WarehouseId == setting.WarehouseId, ct);
        if (existing == null)
        {
            db.StockPolicySettings.Add(setting);
        }
        else
        {
            existing.Update(setting.AllowNegativeStock, setting.RequireApprovalForNegativeStock, setting.AutoExpireBatches, setting.FefoSelectionEnforced, setting.Notes);
        }
        await db.SaveChangesAsync(ct);
        return Ok(setting);
    }
}
