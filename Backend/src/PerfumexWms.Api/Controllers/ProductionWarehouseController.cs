using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Production;

namespace PerfumexWms.Api.Controllers;

[ApiController]
[Route("api/v1/production-warehouse")]
public class ProductionWarehouseController : ControllerBase
{
    private readonly IProductionWarehouseService _service;

    public ProductionWarehouseController(IProductionWarehouseService service) => _service = service;

    [HttpPost("issues")]
    public async Task<IActionResult> CreateIssue([FromBody] CreateProductionIssueRequest req, CancellationToken ct) =>
        Ok(await _service.CreateIssueAsync(req, ct));

    [HttpPost("returns")]
    public async Task<IActionResult> CreateReturn([FromBody] CreateProductionReturnRequest req, CancellationToken ct) =>
        Ok(await _service.CreateReturnAsync(req, ct));

    [HttpPost("receipts")]
    public async Task<IActionResult> CreateReceipt([FromBody] CreateProductionReceiptRequest req, CancellationToken ct) =>
        Ok(await _service.CreateReceiptAsync(req, ct));

    [HttpGet("warehouse/{warehouseId:guid}")]
    public async Task<IActionResult> List(Guid warehouseId, CancellationToken ct) =>
        Ok(await _service.ListOperationsAsync(warehouseId, ct));
}
