namespace PerfumexWms.Application.Inbound;

public interface IAppointmentService
{
    Task<InboundAppointmentDto> ScheduleAppointmentAsync(CreateAppointmentRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<InboundAppointmentDto>> GetAppointmentsAsync(Guid? warehouseId = null, DateTime? startDate = null, DateTime? endDate = null, CancellationToken cancellationToken = default);
    /// <summary>Assigns named workers (tasks20 T140); each must be active, hold Inbound.Receiving.Execute and be free at that time.</summary>
    Task<AppointmentWorkersDto> AssignWorkersAsync(Guid appointmentId, IReadOnlyList<Guid> userIds, CancellationToken cancellationToken = default);
    Task<InboundAppointmentDto> MarkArrivedAsync(Guid appointmentId, CancellationToken cancellationToken = default);
    Task<ReceivingSessionDto> ConvertToReceivingSessionAsync(Guid appointmentId, Guid? receivingLocationId = null, CancellationToken cancellationToken = default);
}

public sealed record AppointmentWorkerDto(Guid UserId, string UserName, string DisplayName);
public sealed record AppointmentWorkersDto(Guid AppointmentId, IReadOnlyList<AppointmentWorkerDto> Workers);
public sealed record AssignWorkersBody(List<Guid> UserIds);
