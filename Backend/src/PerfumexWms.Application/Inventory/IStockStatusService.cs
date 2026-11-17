namespace PerfumexWms.Application.Inventory;

public interface IStockStatusService
{
    Task<StockStatusChangeRequestDto> RequestStatusChangeAsync(CreateStockStatusChangeRequest request, CancellationToken cancellationToken = default);
    Task<StockStatusChangeRequestDto> ApproveOrRejectStatusChangeAsync(Guid requestId, ApproveStockStatusRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<QuarantineStockDto>> GetQuarantineStockAsync(Guid? warehouseId = null, CancellationToken cancellationToken = default);
}
