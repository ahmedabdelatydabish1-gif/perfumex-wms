namespace PerfumexWms.Application.Inventory;

public interface IStockPostingService
{
    Task<StockPostingResultDto> PostTransactionAsync(PostStockRequest request, CancellationToken cancellationToken = default);
    Task<StockPostingResultDto> PostTransactionAsync(PostStockTransactionRequest request, CancellationToken cancellationToken = default);
    Task<StockPostingResultDto> ReverseTransactionAsync(Guid transactionId, ReverseTransactionRequest request, CancellationToken cancellationToken = default);
    Task<decimal> GetAvailableStockAsync(Guid warehouseId, Guid locationId, Guid itemId, Guid? variantId = null, Guid? batchId = null, CancellationToken cancellationToken = default);
}
