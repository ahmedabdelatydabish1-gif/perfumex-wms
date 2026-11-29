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
    /// <summary>The count sheet; blind counts hide the system quantity and the variance (tasks20 T131).</summary>
    Task<CountSheetDto> GetSheetAsync(Guid cycleCountId, bool mayReview, CancellationToken ct = default);
    /// <summary>Ends counting: the differences become one adjustment pending approval; nothing is posted (tasks20 T131).</summary>
    Task<CountSheetDto> SubmitAsync(Guid cycleCountId, Guid requestedByUserId, CancellationToken ct = default);
    /// <summary>Another person rejects the adjustment with a reason; the lines with differences go back for a recount.</summary>
    Task<StockAdjustment> RejectStockAdjustmentAsync(Guid adjustmentId, Guid userId, string reason, CancellationToken ct = default);
}
