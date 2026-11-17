using PerfumexWms.Domain.Counting;

namespace PerfumexWms.Application.Counting;

public interface ICountingService
{
    Task<CycleCount> CreateCycleCountAsync(CreateCycleCountRequest request, CancellationToken ct = default);
    Task<CycleCountLine> RecordCountAsync(RecordCountRequest request, CancellationToken ct = default);
    Task<VarianceInvestigation> InvestigateVarianceAsync(VarianceInvestigationRequest request, CancellationToken ct = default);
    Task<PhysicalInventorySession> StartPhysicalInventoryAsync(CreatePhysicalInventoryRequest request, CancellationToken ct = default);
    Task<StockAdjustment> CreateStockAdjustmentAsync(CreateStockAdjustmentRequest request, CancellationToken ct = default);
    Task<StockAdjustment> ApproveStockAdjustmentAsync(Guid adjustmentId, Guid approverUserId, CancellationToken ct = default);
    Task<StockAdjustment> PostStockAdjustmentToLedgerAsync(Guid adjustmentId, CancellationToken ct = default);
    Task<List<CycleCount>> GetCycleCountsAsync(Guid warehouseId, CancellationToken ct = default);
}
