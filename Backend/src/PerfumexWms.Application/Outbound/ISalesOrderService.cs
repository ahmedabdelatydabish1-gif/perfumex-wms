namespace PerfumexWms.Application.Outbound;

public interface ISalesOrderService
{
    Task<SalesOrderDto> CreateAsync(CreateSalesOrderRequest request, CancellationToken ct = default);
    Task<ImportSalesOrderResultDto> ImportSingleAsync(ImportSalesOrderRequest request, CancellationToken ct = default);
    Task<IReadOnlyCollection<ImportSalesOrderResultDto>> ImportBatchAsync(ImportSalesOrdersBatchRequest request, CancellationToken ct = default);
    Task<SalesOrderDto> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<IReadOnlyCollection<SalesOrderDto>> GetListAsync(SalesOrderFilter filter, CancellationToken ct = default);
    Task<SalesOrderDto> ConfirmAsync(Guid id, CancellationToken ct = default);
    Task<SalesOrderDto> CancelAsync(Guid id, string reason, CancellationToken ct = default);
    /// <summary>An authorized person releases a credit hold with a reason; the order is then confirmed (tasks20 T125).</summary>
    Task<SalesOrderDto> ReleaseCreditAsync(Guid id, string releasedBy, string reason, CancellationToken ct = default);
}
