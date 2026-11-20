namespace PerfumexWms.Application.Inbound;

public interface IAppointmentService
{
    Task<InboundAppointmentDto> ScheduleAppointmentAsync(CreateAppointmentRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<InboundAppointmentDto>> GetAppointmentsAsync(Guid? warehouseId = null, DateTime? startDate = null, DateTime? endDate = null, CancellationToken cancellationToken = default);
    Task<InboundAppointmentDto> MarkArrivedAsync(Guid appointmentId, CancellationToken cancellationToken = default);
    Task<ReceivingSessionDto> ConvertToReceivingSessionAsync(Guid appointmentId, Guid? receivingLocationId = null, CancellationToken cancellationToken = default);
}
