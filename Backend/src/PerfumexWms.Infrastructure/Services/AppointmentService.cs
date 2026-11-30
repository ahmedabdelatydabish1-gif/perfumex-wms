using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Domain.Inbound;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

public sealed class AppointmentService : IAppointmentService
{
    private readonly AppDbContext _db;

    public AppointmentService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<InboundAppointmentDto> ScheduleAppointmentAsync(CreateAppointmentRequest request, CancellationToken cancellationToken = default)
    {
        // tasks20 T140 (F09): a valid window, a real dock, then the conflict check on that dock (v1 checked before choosing
        // the dock, so a request without one was checked against nothing and then put on the first location of the table).
        if (request.ScheduledEndTime <= request.ScheduledStartTime)
            throw new AppException("validation_failed", "The end time must be after the start time.", 400);
        var dockLocationId = request.DockLocationId;
        if (dockLocationId == Guid.Empty || !await _db.Locations.AnyAsync(l => l.Id == dockLocationId && l.WarehouseId == request.WarehouseId, cancellationToken))
            throw new AppException("dock_required", "Choose a dock of this warehouse.", 400);

        var hasConflict = await _db.InboundAppointments
            .AnyAsync(a => a.DockLocationId == dockLocationId
                        && a.Status != "Cancelled"
                        && a.ScheduledStartTime < request.ScheduledEndTime
                        && a.ScheduledEndTime > request.ScheduledStartTime, cancellationToken);
        if (hasConflict)
            throw new AppException("dock_schedule_conflict",
                "The selected dock has an existing scheduled appointment during this time window. Please select a different dock or time.", 409);

        var count = await _db.InboundAppointments.CountAsync(cancellationToken);
        var number = $"APP-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D4}";

        var appointment = new InboundAppointment(
            number,
            request.AsnId,
            request.WarehouseId,
            dockLocationId,
            request.ScheduledStartTime,
            request.ScheduledEndTime,
            request.VehicleInfo,
            request.DriverName,
            request.DriverContact,
            request.ExpectedPallets,
            request.ExpectedCartons,
            request.AssignedTeam,
            request.Notes);

        _db.InboundAppointments.Add(appointment);
        await _db.SaveChangesAsync(cancellationToken);

        return await MapDto(appointment, cancellationToken);
    }

    public async Task<IReadOnlyList<InboundAppointmentDto>> GetAppointmentsAsync(Guid? warehouseId = null, DateTime? startDate = null, DateTime? endDate = null, CancellationToken cancellationToken = default)
    {
        var query = _db.InboundAppointments.AsQueryable();
        if (warehouseId.HasValue && warehouseId.Value != Guid.Empty)
        {
            query = query.Where(a => a.WarehouseId == warehouseId.Value);
        }
        if (startDate.HasValue) query = query.Where(a => a.ScheduledStartTime >= startDate.Value);
        if (endDate.HasValue) query = query.Where(a => a.ScheduledStartTime <= endDate.Value);

        var list = await query.OrderBy(a => a.ScheduledStartTime).ToListAsync(cancellationToken);
        var dtos = new List<InboundAppointmentDto>();
        foreach (var appt in list)
        {
            dtos.Add(await MapDto(appt, cancellationToken));
        }
        return dtos;
    }

    public async Task<InboundAppointmentDto> MarkArrivedAsync(Guid appointmentId, CancellationToken cancellationToken = default)
    {
        var appt = await _db.InboundAppointments.FirstOrDefaultAsync(x => x.Id == appointmentId, cancellationToken)
            ?? throw new AppException("appointment_not_found", "Appointment not found.", 404);

        appt.MarkArrived();
        if (appt.AsnId.HasValue)
        {
            var asn = await _db.Asns.FirstOrDefaultAsync(x => x.Id == appt.AsnId.Value, cancellationToken);
            asn?.TransitionStatus("Arrived");
        }
        await _db.SaveChangesAsync(cancellationToken);

        return await MapDto(appt, cancellationToken);
    }

    public async Task<ReceivingSessionDto> ConvertToReceivingSessionAsync(Guid appointmentId, Guid? receivingLocationId = null, CancellationToken cancellationToken = default)
    {
        var appt = await _db.InboundAppointments.FirstOrDefaultAsync(x => x.Id == appointmentId, cancellationToken)
            ?? throw new AppException("appointment_not_found", "Appointment not found.", 404);

        var count = await _db.ReceivingSessions.CountAsync(cancellationToken);
        var sessionNumber = $"REC-{DateTime.UtcNow:yyyyMMdd}-{count + 1:D4}";

        var session = new ReceivingSession(
            sessionNumber,
            appt.WarehouseId,
            appt.AsnId,
            appt.Id,
            receivingLocationId ?? appt.DockLocationId,
            notes: $"Created from appointment {appt.AppointmentNumber}");

        _db.ReceivingSessions.Add(session);
        if (appt.AsnId.HasValue)
        {
            var asn = await _db.Asns.FirstOrDefaultAsync(x => x.Id == appt.AsnId.Value, cancellationToken);
            asn?.TransitionStatus("ReceivingInProgress");
        }

        await _db.SaveChangesAsync(cancellationToken);

        var wh = await _db.Warehouses.FirstOrDefaultAsync(w => w.Id == session.WarehouseId, cancellationToken);
        var dock = await _db.Locations.FirstOrDefaultAsync(l => l.Id == session.ReceivingLocationId, cancellationToken);

        return new ReceivingSessionDto(
            session.Id, session.SessionNumber, session.WarehouseId, wh?.Name,
            session.AsnId, null, session.AppointmentId, appt.AppointmentNumber,
            session.ReceivingLocationId, dock?.Barcode, session.AssignedUserId,
            session.IsUnplanned, session.Status, session.StartedAt, session.CompletedAt, session.Notes);
    }

    private async Task<InboundAppointmentDto> MapDto(InboundAppointment a, CancellationToken ct)
    {
        var asn = a.AsnId.HasValue ? await _db.Asns.FirstOrDefaultAsync(x => x.Id == a.AsnId.Value, ct) : null;
        var wh = await _db.Warehouses.FirstOrDefaultAsync(w => w.Id == a.WarehouseId, ct);
        var dock = await _db.Locations.FirstOrDefaultAsync(l => l.Id == a.DockLocationId, ct);

        return new InboundAppointmentDto(
            a.Id, a.AppointmentNumber, a.AsnId, asn?.AsnNumber, a.WarehouseId, wh?.Name,
            a.DockLocationId, dock?.Barcode, a.ScheduledStartTime, a.ScheduledEndTime,
            a.VehicleInfo, a.DriverName, a.DriverContact, a.ExpectedPallets, a.ExpectedCartons,
            a.AssignedTeam, a.Status, a.ActualArrivalTime, a.ActualDepartureTime, a.Notes);
    }

    public async Task<AppointmentWorkersDto> AssignWorkersAsync(Guid appointmentId, IReadOnlyList<Guid> userIds, CancellationToken cancellationToken = default)
    {
        var appt = await _db.InboundAppointments.FirstOrDefaultAsync(a => a.Id == appointmentId, cancellationToken)
            ?? throw new NotFoundException("InboundAppointment", appointmentId);
        var ids = userIds.Distinct().ToList();
        var users = await _db.Users.AsNoTracking().Where(u => ids.Contains(u.Id) && u.IsActive).Select(u => new { u.Id, u.UserName, u.DisplayName }).ToListAsync(cancellationToken);
        if (users.Count != ids.Count)
            throw new AppException("worker_not_found", "A worker is unknown or inactive.", 400);
        // Same rule as the authorization handler: the permission, or an admin role (which holds every permission).
        var allowed = await (from ur in _db.UserRoles
                             where ids.Contains(ur.UserId)
                                   && (ur.Role.Code == "SYSTEM_ADMIN" || ur.Role.Code == "COMPANY_ADMIN"
                                       || _db.RolePermissions.Any(rp => rp.RoleId == ur.RoleId && rp.Permission.Code == "Inbound.Receiving.Execute"))
                             select ur.UserId).Distinct().ToListAsync(cancellationToken);
        var notAllowed = users.Where(u => !allowed.Contains(u.Id)).Select(u => u.UserName).ToList();
        if (notAllowed.Count > 0)
            throw new AppException("worker_not_allowed", $"Not allowed to receive goods: {string.Join(", ", notAllowed)}.", 400);
        var others = await _db.InboundAppointments.AsNoTracking()
            .Where(a => a.Id != appt.Id && a.WarehouseId == appt.WarehouseId && a.Status != "Completed" && a.Status != "Cancelled"
                        && a.ScheduledStartTime < appt.ScheduledEndTime && appt.ScheduledStartTime < a.ScheduledEndTime && a.AssignedUserIds != "")
            .ToListAsync(cancellationToken);
        var busy = users.Where(u => others.Any(o => o.Workers.Contains(u.Id))).Select(u => u.UserName).ToList();
        if (busy.Count > 0)
            throw new AppException("worker_busy", $"Already on another booking at that time: {string.Join(", ", busy)}.", 409);
        appt.AssignWorkers(ids);
        await _db.SaveChangesAsync(cancellationToken);
        return new AppointmentWorkersDto(appt.Id, users.Select(u => new AppointmentWorkerDto(u.Id, u.UserName, u.DisplayName)).ToList());
    }
}
