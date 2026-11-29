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
    /// <summary>
    /// Posts a stock transaction. The body has the shape of <see cref="PostStockRequest"/>; it is read into <see cref="StockPostBody"/>
    /// because PostStockRequest and its item type have two constructors, which System.Text.Json cannot bind: every call to this
    /// endpoint answered 500 in v1 (found 29 Nov 2026).
    /// </summary>
    [HttpPost("post"), HasPermission("Inventory.Post")]
    public async Task<ActionResult<StockPostingResultDto>> PostTransaction([FromBody] StockPostBody body, CancellationToken ct)
    {
        var request = new PostStockRequest(body.TransactionNumber, body.TransactionType, body.DocumentType, body.DocumentRef, body.Reason, body.ApprovalRef,
            body.Notes, body.AllowNegativeStockOverride,
            body.Items?.Select(i => new PostStockItemRequest(i.ItemId, i.Quantity, i.UomId, i.ProductVariantId, i.BatchId, i.SerialId, i.SerialNumber,
                i.FromWarehouseId, i.ToWarehouseId, i.FromLocationId, i.ToLocationId, i.FromStockStatusId, i.ToStockStatusId, i.FromProductConditionId,
                i.ToProductConditionId, i.PackagingUnit, i.Reason, i.Notes, i.TransactionType)).ToList());
        var result = await postingService.PostTransactionAsync(request, ct);
        return Ok(result);
    }

    public sealed record StockPostBody(string TransactionNumber, string TransactionType, string? DocumentType, string? DocumentRef, string? Reason,
        string? ApprovalRef, string? Notes, bool AllowNegativeStockOverride, List<StockPostItemBody>? Items);

    public sealed record StockPostItemBody(Guid ItemId, decimal Quantity, Guid UomId, Guid? ProductVariantId, Guid? BatchId, Guid? SerialId, string? SerialNumber,
        Guid? FromWarehouseId, Guid? ToWarehouseId, Guid? FromLocationId, Guid? ToLocationId, Guid? FromStockStatusId, Guid? ToStockStatusId,
        Guid? FromProductConditionId, Guid? ToProductConditionId, string? PackagingUnit, string? Reason, string? Notes, string? TransactionType);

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
