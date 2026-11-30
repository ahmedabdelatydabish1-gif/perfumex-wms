using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Inbound;
using PerfumexWms.Application.Tests.Support;
using PerfumexWms.Domain.Warehouses;
using PerfumexWms.Infrastructure.Identity;
using PerfumexWms.Infrastructure.Services;

namespace PerfumexWms.Application.Tests.Inbound;

/// <summary>tasks20 T140 (F09): a dock is booked for a window; overlapping windows on the same dock are refused.</summary>
public sealed class DockBookingTests
{
    private static readonly DateTime Nine = new(2026, 12, 3, 9, 0, 0, DateTimeKind.Utc);

    private static CreateAppointmentRequest Booking(Guid wh, Guid dock, DateTime start, int hours, string? team = "Team A") =>
        new(null, wh, dock, start, start.AddHours(hours), "DXB-T-1", null, null, 4, 40, team, null);

    [Fact]
    public async Task Overlaps_on_one_dock_are_refused_back_to_back_and_other_docks_are_fine()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var wh = Guid.NewGuid();
        var dock1 = new Location(wh, "R-01-01", "Dock 1", "Ambient");
        var dock2 = new Location(wh, "R-01-02", "Dock 2", "Ambient");
        db.AddRange(dock1, dock2);
        await db.SaveChangesAsync();
        var service = new AppointmentService(db);

        var first = await service.ScheduleAppointmentAsync(Booking(wh, dock1.Id, Nine, 2));
        Assert.Equal("Team A", first.AssignedTeam);
        var clash = await Assert.ThrowsAsync<AppException>(() => service.ScheduleAppointmentAsync(Booking(wh, dock1.Id, Nine.AddHours(1), 2)));
        Assert.Equal("dock_schedule_conflict", clash.Code);
        await service.ScheduleAppointmentAsync(Booking(wh, dock1.Id, Nine.AddHours(2), 1)); // starts when the first ends
        await service.ScheduleAppointmentAsync(Booking(wh, dock2.Id, Nine, 2));
    }

    [Fact]
    public async Task A_booking_needs_a_dock_of_the_warehouse_and_a_window_that_ends_after_it_starts()
    {
        var db = new TestDbContext(TestDb.CreateOptions(), new SystemCurrentUser());
        var wh = Guid.NewGuid();
        var dock = new Location(wh, "R-01-01", "Dock 1", "Ambient");
        db.Add(dock);
        await db.SaveChangesAsync();
        var service = new AppointmentService(db);
        Assert.Equal("dock_required", (await Assert.ThrowsAsync<AppException>(() => service.ScheduleAppointmentAsync(Booking(wh, Guid.Empty, Nine, 1)))).Code);
        Assert.Equal("validation_failed", (await Assert.ThrowsAsync<AppException>(() => service.ScheduleAppointmentAsync(Booking(wh, dock.Id, Nine, 0)))).Code);
    }
}
