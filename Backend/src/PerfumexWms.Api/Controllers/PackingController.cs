using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Outbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/packing"), Authorize(Policy = "FullSession")]
public sealed class PackingController(IPackingKittingService packingService) : ControllerBase
{
    [HttpGet("order-by-sales-order/{salesOrderId}"), HasPermission("Packing.View")]
    public async Task<ActionResult<PackingOrderDto>> GetOrCreateOrder(Guid salesOrderId, [FromQuery] string? packingStation, CancellationToken ct)
    {
        var result = await packingService.GetOrCreatePackingOrderForSalesOrderAsync(salesOrderId, packingStation, ct);
        return Ok(result);
    }

    [HttpPost("packages"), HasPermission("Packing.Edit")]
    public async Task<ActionResult<PackageDto>> CreatePackage([FromBody] CreatePackageRequest request, CancellationToken ct)
    {
        var result = await packingService.CreatePackageAsync(request, ct);
        return Ok(result);
    }

    /// <summary>Pack-station photo against the expected version's reference image (tasks20 T186).</summary>
    [HttpPost("packages/{id:guid}/photo-check"), HasPermission("Packing.Edit")]
    [RequestSizeLimit(8 * 1024 * 1024)]
    public async Task<ActionResult<PackPhotoCheckDto>> PhotoCheck(Guid id, [FromBody] PackPhotoCheckRequest request,
        [FromServices] PerfumexWms.Infrastructure.Services.PackPhotoCheckService photos, CancellationToken ct) =>
        Ok(await photos.CheckAsync(id, request, ct));

    /// <summary>The package's shipping label (SSCC, ship-to, hazard warning) as ZPL (tasks20 T143).</summary>
    [HttpGet("packages/{id:guid}/label"), HasPermission("Packing.View")]
    public async Task<ActionResult<ShippingLabelDto>> Label(Guid id, CancellationToken ct) => Ok(await packingService.GetShippingLabelAsync(id, ct));

    [HttpPost("pack-item"), HasPermission("Packing.Edit")]
    public async Task<ActionResult<PackageDto>> PackItem([FromBody] PackItemScanRequest request, CancellationToken ct)
    {
        var result = await packingService.PackItemAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("seal-package"), HasPermission("Packing.Edit")]
    public async Task<ActionResult<PackageDto>> SealPackage([FromBody] SealPackageRequest request, CancellationToken ct)
    {
        var result = await packingService.SealPackageAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("orders/{id}/complete"), HasPermission("Packing.Edit")]
    public async Task<ActionResult<PackingOrderDto>> CompleteOrder(Guid id, CancellationToken ct)
    {
        var result = await packingService.CompletePackingOrderAsync(id, ct);
        return Ok(result);
    }

    [HttpPost("suggest-package-type"), HasPermission("Packing.View")]
    public async Task<ActionResult<PackageTypeSuggestionDto>> SuggestPackageType([FromBody] SuggestPackageTypeRequest request, CancellationToken ct)
    {
        var result = await packingService.SuggestPackageTypeAsync(request, ct);
        return Ok(result);
    }
}
