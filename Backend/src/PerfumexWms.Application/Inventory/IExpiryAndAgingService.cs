namespace PerfumexWms.Application.Inventory;

public interface IExpiryAndAgingService
{
    Task<ExpiryDashboardDto> GetExpiryDashboardAsync(Guid? warehouseId = null, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<FefoRecommendationDto>> GetFefoRecommendationsAsync(Guid itemId, decimal requiredQuantity, Guid? warehouseId = null, CancellationToken cancellationToken = default);
    Task<int> ExecuteDailyExpiryCheckAsync(CancellationToken cancellationToken = default);
}
