using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Infrastructure.Identity;

namespace PerfumexWms.Api.Controllers;

[ApiController, ApiVersion("1.0"), Route("api/v{version:apiVersion}/inbound-appointments"), Authorize(Policy = "FullSession")]
public sealed class InboundAppointmentsController(IAppointmentService appointmentService) : ControllerBase
{
    [HttpPost, HasPermission("Inbound.Appointments.Schedule")]
    public async Task<ActionResult<InboundAppointmentDto>> Schedule([FromBody] CreateAppointmentRequest request, CancellationToken ct)
    {
        var result = await appointmentService.ScheduleAppointmentAsync(request, ct);
        return Ok(result);
    }

    [HttpGet, HasPermission("Inbound.Appointments.View")]
    public async Task<ActionResult<IReadOnlyList<InboundAppointmentDto>>> GetAppointments([FromQuery] Guid? warehouseId, [FromQuery] DateTime? startDate, [FromQuery] DateTime? endDate, CancellationToken ct)
    {
        var result = await appointmentService.GetAppointmentsAsync(warehouseId, startDate, endDate, ct);
        return Ok(result);
    }

    [HttpPut("{id:guid}/workers"), HasPermission("Inbound.Appointments.Update")]
    public async Task<ActionResult<AppointmentWorkersDto>> AssignWorkers(Guid id, [FromBody] AssignWorkersBody body, CancellationToken ct) =>
        Ok(await appointmentService.AssignWorkersAsync(id, body.UserIds, ct));

    [HttpPost("{id:guid}/arrived"), HasPermission("Inbound.Appointments.Update")]
    public async Task<ActionResult<InboundAppointmentDto>> MarkArrived(Guid id, CancellationToken ct)
    {
        var result = await appointmentService.MarkArrivedAsync(id, ct);
        return Ok(result);
    }

    [HttpPost("{id:guid}/convert-to-receiving"), HasPermission("Inbound.Receiving.Start")]
    public async Task<ActionResult<ReceivingSessionDto>> ConvertToReceiving(Guid id, [FromQuery] Guid? receivingLocationId, CancellationToken ct)
    {
        var result = await appointmentService.ConvertToReceivingSessionAsync(id, receivingLocationId, ct);
        return Ok(result);
    }
}
