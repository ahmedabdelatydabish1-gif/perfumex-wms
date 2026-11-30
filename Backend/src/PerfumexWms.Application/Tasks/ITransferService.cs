namespace PerfumexWms.Application.Tasks;

public interface ITransferService
{
    // Intra-warehouse Relocation
    Task<InternalTransferDto> RelocateStockAsync(CreateInternalTransferRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<InternalTransferDto>> GetInternalTransfersAsync(Guid warehouseId, CancellationToken ct = default);

    // Inter-Warehouse Transfer Lifecycle
    Task<InterWarehouseTransferDto> CreateTransferAsync(CreateInterWarehouseTransferRequest request, CancellationToken ct = default);
    Task<InterWarehouseTransferDto> ApproveTransferAsync(Guid transferId, CancellationToken ct = default);
    Task<InterWarehouseTransferDto> DispatchTransferAsync(Guid transferId, string? carrier, string? tracking, CancellationToken ct = default);
    Task<InterWarehouseTransferDto> ReceiveTransferLineAsync(ReceiveTransferScanRequest request, CancellationToken ct = default);
    Task<InterWarehouseTransferDto> CloseTransferAsync(Guid transferId, CancellationToken ct = default);
    Task<InterWarehouseTransferDto> ReconcileVarianceAsync(ReconcileVarianceRequest request, CancellationToken ct = default);

    Task<InterWarehouseTransferDto> GetTransferByIdAsync(Guid id, CancellationToken ct = default);
    Task<IReadOnlyList<InterWarehouseTransferDto>> GetTransfersAsync(Guid? sourceWarehouseId, Guid? destinationWarehouseId, string? status, CancellationToken ct = default);
    /// <summary>Stock between warehouses: shipped on a transfer and not received yet (tasks20 T147, F53).</summary>
    Task<IReadOnlyList<InTransitStockDto>> GetInTransitStockAsync(Guid? warehouseId, CancellationToken ct = default);
}

public sealed record InTransitStockDto(Guid TransferId, string TransferNumber, Guid SourceWarehouseId, Guid DestinationWarehouseId, Guid ItemId,
    Guid? BatchId, decimal Shipped, decimal Received, decimal InTransit, DateTime? DispatchedAt);
