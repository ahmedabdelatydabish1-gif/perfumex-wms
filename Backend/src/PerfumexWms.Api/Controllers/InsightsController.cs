using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Ai;
using PerfumexWms.Application.Insights;
using PerfumexWms.Application.Notifications;
using PerfumexWms.Application.Quality;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

/// <summary>Phase 7 tier B (tasks20 T191-T202, T210). Reads need view permissions; scans that raise cards need Ai.Cards.Decide.</summary>
[ApiController, Authorize(Policy = "FullSession")]
[Route("api/v1/insights")]
public sealed class InsightsController(IInsightsService insights, IQualityInsightsService quality, IMessageChannelService channels) : ControllerBase
{
    [HttpGet("supplier-risk"), HasPermission("Supplier.View")]
    public async Task<IActionResult> SupplierRisk([FromQuery] int days = 180, CancellationToken ct = default) => Ok(await insights.SupplierRiskAsync(days, ct));

    [HttpGet("movement-heat/{warehouseId:guid}"), HasPermission("Inventory.View")]
    public async Task<IActionResult> MovementHeat(Guid warehouseId, [FromQuery] int days = 30, CancellationToken ct = default) => Ok(await insights.MovementHeatAsync(warehouseId, days, ct));

    [HttpGet("min-levels/{warehouseId:guid}"), HasPermission("Replenishment.View")]
    public async Task<IActionResult> MinLevels(Guid warehouseId, [FromQuery] int days = 90, CancellationToken ct = default) => Ok(await insights.MinLevelProposalsAsync(warehouseId, days, ct));

    [HttpGet("transfer-suggestions"), HasPermission("Transfers.View")]
    public async Task<IActionResult> TransferSuggestions(CancellationToken ct) => Ok(await insights.TransferSuggestionsAsync(ct));

    [HttpPost("sensors/{warehouseId:guid}/simulate"), HasPermission("Safety.Edit")]
    public async Task<IActionResult> SimulateSensors(Guid warehouseId, CancellationToken ct) => Ok(await insights.SimulateReadingsAsync(warehouseId, ct));

    [HttpGet("sensors/{warehouseId:guid}"), HasPermission("Safety.View")]
    public async Task<IActionResult> Sensors(Guid warehouseId, [FromQuery] int hours = 24, CancellationToken ct = default) => Ok(await insights.ReadingsAsync(warehouseId, hours, ct));

    [HttpPost("scans/silent-loss/{warehouseId:guid}"), HasPermission(AiPermissions.CardsDecide)]
    public async Task<IActionResult> SilentLoss(Guid warehouseId, CancellationToken ct) => Ok(await insights.SilentLossScanAsync(warehouseId, ct));

    [HttpPost("scans/slow-stock/{warehouseId:guid}"), HasPermission(AiPermissions.CardsDecide)]
    public async Task<IActionResult> SlowStock(Guid warehouseId, [FromQuery] int days = 90, CancellationToken ct = default) => Ok(await insights.SlowStockScanAsync(warehouseId, days, ct));

    [HttpGet("heat-expiry/{warehouseId:guid}"), HasPermission("Inventory.View")]
    public async Task<IActionResult> HeatExpiry(Guid warehouseId, CancellationToken ct) => Ok(await insights.HeatAdjustedExpiryAsync(warehouseId, ct));

    [HttpGet("forecast/{warehouseId:guid}"), HasPermission("Labor.View")]
    public async Task<IActionResult> Forecast(Guid warehouseId, [FromQuery] int weeks = 8, CancellationToken ct = default) => Ok(await insights.ForecastAsync(warehouseId, weeks, ct));

    [HttpGet("tracking/{shipmentId:guid}"), HasPermission("Shipments.View")]
    public async Task<IActionResult> Tracking(Guid shipmentId, CancellationToken ct) => Ok(await insights.TrackShipmentAsync(shipmentId, ct));

    [HttpGet("specifications/{itemId:guid}"), HasPermission("Quality.Inspections.View")]
    public async Task<IActionResult> Specification(Guid itemId, CancellationToken ct) => Ok(await quality.ListSpecificationAsync(itemId, ct));

    [HttpPost("specifications/{itemId:guid}"), HasPermission("Quality.Templates.Manage")]
    public async Task<IActionResult> AddSpecification(Guid itemId, [FromBody] AddSpecificationRequest request, CancellationToken ct) =>
        Ok(await quality.AddSpecificationAsync(itemId, request, ct));

    [HttpPost("specifications/{itemId:guid}/compare"), HasPermission("Quality.Inspections.Execute")]
    public async Task<IActionResult> Compare(Guid itemId, [FromBody] CompareCertificateRequest request, CancellationToken ct) =>
        Ok(await quality.CompareCertificateAsync(itemId, request, ct));

    [HttpPost("damage-claim/{grnId:guid}"), HasPermission("Inbound.GRN.View")]
    public async Task<IActionResult> DamageClaim(Guid grnId, CancellationToken ct) => Ok(await quality.DraftDamageClaimAsync(grnId, ct));

    [HttpPost("messages"), HasPermission("Notification.Create")]
    public async Task<IActionResult> SendMessage([FromBody] SendMessageRequest request, CancellationToken ct) =>
        Ok(request.Channel switch
        {
            "Email" => await channels.SendEmailAsync(request.UserId, request.Subject ?? "Perfumex WMS", request.Body, ct),
            "WhatsApp" => await channels.SendWhatsAppAsync(request.UserId, request.Body, ct),
            _ => throw new PerfumexWms.Application.Exceptions.AppException("channel_unknown", "The channel is Email or WhatsApp.", 400),
        });
}
