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
}
