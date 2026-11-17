namespace PerfumexWms.Application.Inbound;

public interface ICrossDockService
{
    Task<CrossDockOrderDto> CreateCrossDockOrderAsync(CreateCrossDockRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CrossDockOrderDto>> GetCrossDockOrdersAsync(Guid? grnId = null, CancellationToken cancellationToken = default);
    Task<CrossDockOrderDto> PassQcAsync(Guid crossDockId, CancellationToken cancellationToken = default);
    Task<CrossDockOrderDto> MarkStagedAsync(Guid crossDockId, CancellationToken cancellationToken = default);
}
