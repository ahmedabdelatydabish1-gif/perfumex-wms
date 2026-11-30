using Microsoft.EntityFrameworkCore;
using PerfumexWms.Application.Exceptions;
using PerfumexWms.Application.Reports;
using PerfumexWms.Domain.Notifications;
using PerfumexWms.Domain.Reports;
using PerfumexWms.Infrastructure.Persistence;

namespace PerfumexWms.Infrastructure.Services;

/// <summary>
/// Scheduled reports (tasks20 T150). A recipient must hold Report.View, checked when the schedule is made and again at each send
/// (a user who lost the permission is skipped). Delivery is an in-app notification linking to the report page; e-mail is not built.
/// </summary>
public sealed class ReportScheduleService(AppDbContext db) : IReportScheduleService
{
    public const string RequiredPermission = "Report.View";

    public static readonly string[] ReportCodes =
        ["inventory", "inventory-aging", "brand-authenticity", "inbound", "outbound", "transfers", "perfume-ops", "warehouse", "counting", "labor"];

    public async Task<IReadOnlyList<ReportScheduleDto>> ListAsync(CancellationToken ct = default) =>
        (await db.ReportSchedules.OrderBy(s => s.ReportCode).ToListAsync(ct)).Select(ToDto).ToList();

    public async Task<ReportScheduleDto> CreateAsync(CreateReportScheduleRequest request, CancellationToken ct = default)
    {
        if (!ReportCodes.Contains(request.ReportCode))
            throw new AppException("report_unknown", "Unknown report.", 400);
        if (request.Frequency is not ("Daily" or "Weekly") || request.HourUtc is < 0 or > 23)
            throw new AppException("schedule_invalid", "Frequency is Daily or Weekly and the hour is 0 to 23.", 400);
        if (request.RecipientUserIds is not { Count: > 0 })
            throw new AppException("recipients_required", "Choose at least one recipient.", 400);
        var allowed = await AuthorizedAsync(request.RecipientUserIds, ct);
        var refused = request.RecipientUserIds.Except(allowed).ToList();
        if (refused.Count > 0)
            throw new AppException("recipient_not_authorized", $"{refused.Count} recipient(s) may not see reports.", 403);
        var schedule = new ReportSchedule(request.ReportCode, request.Frequency, request.HourUtc, request.RecipientUserIds);
        db.ReportSchedules.Add(schedule);
        await db.SaveChangesAsync(ct);
        return ToDto(schedule);
    }

    public async Task DeactivateAsync(Guid id, CancellationToken ct = default)
    {
        var s = await db.ReportSchedules.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("ReportSchedule", id);
        s.Deactivate();
        await db.SaveChangesAsync(ct);
    }

    public async Task<int> SendDueAsync(DateTime nowUtc, CancellationToken ct = default)
    {
        var sent = 0;
        var due = (await db.ReportSchedules.Where(x => x.IsActive).ToListAsync(ct)).Where(x => x.IsDue(nowUtc)).ToList();
        foreach (var s in due)
        {
            foreach (var userId in await AuthorizedAsync(s.Recipients, ct))
            {
                db.Notifications.Add(new Notification
                {
                    UserId = userId,
                    Category = "ScheduledReport",
                    Title = $"report:{s.ReportCode}",
                    Message = $"/reports/{s.ReportCode}",
                    Severity = NotificationSeverity.Info,
                });
                sent++;
            }
            s.MarkSent(nowUtc);
        }
        await db.SaveChangesAsync(ct);
        return sent;
    }

    private async Task<List<Guid>> AuthorizedAsync(IEnumerable<Guid> userIds, CancellationToken ct)
    {
        var ids = userIds.ToList();
        // Same rule as the authorization handler: the permission, or an admin role (which holds every permission).
        return await (from ur in db.UserRoles
                      where ids.Contains(ur.UserId)
                            && (ur.Role.Code == "SYSTEM_ADMIN" || ur.Role.Code == "COMPANY_ADMIN"
                                || db.RolePermissions.Any(rp => rp.RoleId == ur.RoleId && rp.Permission.Code == RequiredPermission && rp.Permission.IsActive))
                      select ur.UserId).Distinct().ToListAsync(ct);
    }

    private static ReportScheduleDto ToDto(ReportSchedule s) =>
        new(s.Id, s.ReportCode, s.Frequency, s.HourUtc, s.Recipients.ToList(), s.IsActive, s.LastSentAt);
}
