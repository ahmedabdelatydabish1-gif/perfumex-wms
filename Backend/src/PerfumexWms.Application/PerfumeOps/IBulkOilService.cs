namespace PerfumexWms.Application.PerfumeOps;

public interface IBulkOilService
{
    Task<BulkMovementResultDto> WithdrawStockAsync(Guid containerId, BulkWithdrawalRequest request, CancellationToken ct = default);
    Task<List<BulkContainerDto>> GetContainersAsync(Guid warehouseId, CancellationToken ct = default);
    Task<SellabilityPolicyDto> GetSellabilityPolicyAsync(string conditionCode, CancellationToken ct = default);
}
