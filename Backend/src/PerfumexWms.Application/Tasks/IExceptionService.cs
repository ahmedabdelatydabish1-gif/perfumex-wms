namespace PerfumexWms.Application.Tasks;

public interface IExceptionService
{
    Task<WarehouseExceptionDto> ReportExceptionAsync(CreateExceptionRequest request, CancellationToken ct = default);
    Task<WarehouseExceptionDto> AssignExceptionAsync(Guid exceptionId, Guid userId, CancellationToken ct = default);
    Task<WarehouseExceptionDto> ResolveExceptionAsync(ResolveExceptionRequest request, CancellationToken ct = default);
    Task<WarehouseExceptionDto> CloseExceptionAsync(Guid exceptionId, CancellationToken ct = default);
    Task<IReadOnlyList<WarehouseExceptionDto>> GetExceptionsAsync(Guid warehouseId, string? status, CancellationToken ct = default);
}
