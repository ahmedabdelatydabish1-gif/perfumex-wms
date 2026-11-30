using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Reports;

/// <summary>A report sent on a schedule to named users (tasks20 T150, F68). Delivery checks each recipient's permission at send time.</summary>
public sealed class ReportSchedule : BaseEntity
{
    private ReportSchedule() { }

    public ReportSchedule(string reportCode, string frequency, int hourUtc, IEnumerable<Guid> recipients)
    {
        if (frequency is not ("Daily" or "Weekly")) throw new ArgumentException("Frequency is Daily or Weekly.", nameof(frequency));
        if (hourUtc is < 0 or > 23) throw new ArgumentOutOfRangeException(nameof(hourUtc));
        ReportCode = reportCode;
        Frequency = frequency;
        HourUtc = hourUtc;
        RecipientUserIds = string.Join(',', recipients.Distinct());
        IsActive = true;
    }

    public string ReportCode { get; private set; } = string.Empty;
    public string Frequency { get; private set; } = "Daily";
    public int HourUtc { get; private set; }
    public string RecipientUserIds { get; private set; } = string.Empty;
    public bool IsActive { get; private set; }
    public DateTime? LastSentAt { get; private set; }

    public IReadOnlyList<Guid> Recipients =>
        RecipientUserIds.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(Guid.Parse).ToList();

    public bool IsDue(DateTime nowUtc)
    {
        if (!IsActive || nowUtc.Hour < HourUtc) return false;
        if (LastSentAt == null) return true;
        var period = Frequency == "Weekly" ? TimeSpan.FromDays(7) : TimeSpan.FromDays(1);
        return LastSentAt.Value.Date.Add(period) <= nowUtc.Date;
    }

    public void MarkSent(DateTime nowUtc) => LastSentAt = nowUtc;
    public void Deactivate() => IsActive = false;
}
