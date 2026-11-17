namespace PerfumexWms.Application.Production;

public interface IProductionWarehouseService
{
    Task<Guid> CreateIssueAsync(CreateProductionIssueRequest request, CancellationToken ct = default);
    Task<Guid> CreateReturnAsync(CreateProductionReturnRequest request, CancellationToken ct = default);
    Task<Guid> CreateReceiptAsync(CreateProductionReceiptRequest request, CancellationToken ct = default);
    Task<List<ProductionSummaryDto>> ListOperationsAsync(Guid warehouseId, CancellationToken ct = default);
}
