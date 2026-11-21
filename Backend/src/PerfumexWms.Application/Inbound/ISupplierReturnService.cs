namespace PerfumexWms.Application.Inbound;

public interface ISupplierReturnService
{
    Task<SupplierReturnDto> RequestReturnAsync(CreateSupplierReturnRequest request, CancellationToken cancellationToken = default);
    Task<SupplierReturnDto> ApproveReturnAsync(Guid returnId, CancellationToken cancellationToken = default);
    Task<SupplierReturnDto> MarkLinePickedAsync(Guid returnId, Guid lineId, CancellationToken cancellationToken = default);
    Task<SupplierReturnDto> ConfirmDispatchAsync(Guid returnId, ConfirmDispatchSupplierReturnRequest? request = null, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<SupplierReturnDto>> GetReturnsAsync(Guid? warehouseId = null, CancellationToken cancellationToken = default);
}
