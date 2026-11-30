using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Integration;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

/// <summary>ERP exchange (tasks20 T153). Simulated: every response carries mode "Simulated".</summary>
[ApiController, Microsoft.AspNetCore.Authorization.Authorize(Policy = "FullSession")]
[Route("api/v1/erp")]
public sealed class ErpController(IErpAdapter erp) : ControllerBase
{
    [HttpGet("mode"), HasPermission("Integration.View")]
    public IActionResult GetMode() => Ok(new { mode = erp.Mode });

    [HttpPost("goods-receipts/{grnId:guid}"), HasPermission("Integration.Edit")]
    public async Task<ActionResult<ErpExchangeDto>> ExportGoodsReceipt(Guid grnId, CancellationToken ct) =>
        Ok(await erp.ExportGoodsReceiptAsync(grnId, ct));

    [HttpPost("shipments/{shipmentId:guid}"), HasPermission("Integration.Edit")]
    public async Task<ActionResult<ErpExchangeDto>> ExportShipment(Guid shipmentId, CancellationToken ct) =>
        Ok(await erp.ExportShipmentConfirmationAsync(shipmentId, ct));

    [HttpPost("stock-levels/{warehouseId:guid}"), HasPermission("Integration.Edit")]
    public async Task<ActionResult<ErpExchangeDto>> ExportStock(Guid warehouseId, CancellationToken ct) =>
        Ok(await erp.ExportStockLevelsAsync(warehouseId, ct));

    [HttpPost("orders"), HasPermission("Integration.Edit")]
    public async Task<ActionResult<ErpExchangeDto>> ImportOrder([FromBody] ErpImportOrderRequest request, CancellationToken ct) =>
        Ok(await erp.ImportOrderAsync(request, ct));
}
