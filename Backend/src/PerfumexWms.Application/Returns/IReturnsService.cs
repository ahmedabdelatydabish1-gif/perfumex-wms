namespace PerfumexWms.Application.Returns;

public interface IReturnsService
{
    Task<Guid> IntakeCustomerReturnAsync(CustomerReturnIntakeRequest request, CancellationToken ct = default);
    Task InspectAndDisposeLineAsync(InspectReturnLineRequest request, CancellationToken ct = default);
    Task<Guid> ReportDamageAsync(DamageReportRequest request, CancellationToken ct = default);
    Task<Guid> RequestWriteOffAsync(WriteOffRequest request, CancellationToken ct = default);
    Task ApproveWriteOffAsync(Guid writeOffId, CancellationToken ct = default);
    Task<List<CustomerReturnDto>> ListReturnsAsync(Guid warehouseId, CancellationToken ct = default);
}
