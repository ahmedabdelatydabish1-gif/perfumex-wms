namespace PerfumexWms.Application.Outbound;

public interface IPackingKittingService
{
    Task<PackingOrderDto> GetOrCreatePackingOrderForSalesOrderAsync(Guid salesOrderId, string? packingStation = null, CancellationToken ct = default);
    Task<PackageDto> CreatePackageAsync(CreatePackageRequest request, CancellationToken ct = default);
    Task<PackageDto> PackItemAsync(PackItemScanRequest request, CancellationToken ct = default);
    Task<PackageDto> SealPackageAsync(SealPackageRequest request, CancellationToken ct = default);
    Task<PackingOrderDto> CompletePackingOrderAsync(Guid packingOrderId, CancellationToken ct = default);
    Task<PackageTypeSuggestionDto> SuggestPackageTypeAsync(SuggestPackageTypeRequest request, CancellationToken ct = default);

    Task<IReadOnlyCollection<KittingTemplateDto>> GetKittingTemplatesAsync(CancellationToken ct = default);
    Task<KittingSessionDto> ExecuteKittingAsync(ExecuteKittingSessionRequest request, CancellationToken ct = default);
    /// <summary>Takes kits apart: the kit leaves stock and its components come back as available (tasks20 T148).</summary>
    Task DisassembleKitAsync(DisassembleKitRequest request, CancellationToken ct = default);
    /// <summary>Moves sellable units to the non-sellable Tester or Sample status (tasks20 T148).</summary>
    Task MarkNonSellableAsync(MarkNonSellableRequest request, CancellationToken ct = default);
    /// <summary>The shipping label of a package: SSCC as GS1-128 (00), ship-to, order, and the hazard warning when the order holds flammable items (tasks20 T143).</summary>
    Task<ShippingLabelDto> GetShippingLabelAsync(Guid packageId, CancellationToken ct = default);
}

public sealed record ShippingLabelDto(Guid PackageId, string Sscc, string OrderNumber, string CustomerName, string? ShipTo, bool Hazardous, string? HazardText, string Zpl);

/// <summary>tasks20 T186: the pack-station photo and the reference version the order expects (one reference image per version).</summary>
public sealed record PackPhotoCheckRequest(string PhotoBase64, string ExpectedReference);
/// <summary>Verdict: pass, wrong-version (stop and repack) or person-check (unsure). Mode says whether the ai-service really ran.</summary>
public sealed record PackPhotoCheckDto(Guid PackageId, string Verdict, string? Match, string Mode);
public sealed record DisassembleKitRequest(Guid KittingTemplateId, Guid WarehouseId, Guid KitLocationId, Guid TargetLocationId, decimal Quantity, string Reason);
public sealed record MarkNonSellableRequest(Guid StockBalanceId, decimal Quantity, string TargetStatusCode, string Reason);
