using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.Platform;

public class ConfigSetting : BaseEntity
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public string ScopeLevel { get; set; } = "System"; // System, Company, Branch, Warehouse, Item
    public Guid? ScopeId { get; set; }
    public string Description { get; set; } = string.Empty;
    public DateTime? EffectiveFrom { get; set; }
    public DateTime? EffectiveTo { get; set; }
}

public class NumberingSequence : BaseEntity
{
    public string EntityName { get; set; } = string.Empty;
    public string Prefix { get; set; } = string.Empty;
    public string Suffix { get; set; } = string.Empty;
    public long CurrentValue { get; set; }
    public int PaddingLength { get; set; } = 6;
    public string YearPattern { get; set; } = "YYYY"; // YYYY, YY, or NONE
    public string ResetFrequency { get; set; } = "Never"; // Never, Yearly, Monthly
    public DateTime? LastResetDate { get; set; }

    public string FormatNext(DateTime? utcNow = null)
    {
        var now = utcNow ?? DateTime.UtcNow;
        if (ShouldReset(now))
        {
            CurrentValue = 0;
            LastResetDate = now;
        }
        else if (!LastResetDate.HasValue)
        {
            LastResetDate = now;
        }

        CurrentValue++;
        return FormatValue(this, CurrentValue, now);
    }

    public string PreviewNext(DateTime? utcNow = null)
    {
        var now = utcNow ?? DateTime.UtcNow;
        var nextValue = ShouldReset(now) ? 1 : CurrentValue + 1;
        return FormatValue(this, nextValue, now);
    }

    private bool ShouldReset(DateTime now)
    {
        if (!LastResetDate.HasValue) return false;
        return (ResetFrequency ?? string.Empty).Trim().ToLowerInvariant() switch
        {
            "yearly" => LastResetDate.Value.Year != now.Year,
            "monthly" => LastResetDate.Value.Year != now.Year || LastResetDate.Value.Month != now.Month,
            _ => false
        };
    }

    private static string FormatValue(NumberingSequence sequence, long value, DateTime now)
    {
        var year = (sequence.YearPattern ?? "YYYY").Trim().ToUpperInvariant() switch
        {
            "YY" => now.ToString("yy", System.Globalization.CultureInfo.InvariantCulture),
            "NONE" => string.Empty,
            _ => now.ToString("yyyy", System.Globalization.CultureInfo.InvariantCulture)
        };
        var yearSegment = year.Length == 0 ? string.Empty : $"{year}-";
        var padding = Math.Clamp(sequence.PaddingLength, 1, 20);
        var number = value.ToString(System.Globalization.CultureInfo.InvariantCulture).PadLeft(padding, '0');
        return $"{sequence.Prefix}{yearSegment}{number}{sequence.Suffix}".Trim();
    }
}

public class SavedFilter : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string EntityName { get; set; } = string.Empty;
    public Guid UserId { get; set; }
    public bool IsShared { get; set; }
    public bool IsDefault { get; set; }
    public string FilterJson { get; set; } = "{}";
    public string ColumnsJson { get; set; } = "[]";
    public string SortJson { get; set; } = "{}";
}

public class OperationalCalendar : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public Guid? WarehouseId { get; set; }
    public Guid? BranchId { get; set; }
    public string TimeZone { get; set; } = "UTC";
    public string WorkingDaysMask { get; set; } = "0111110"; // Sun-Thu or Mon-Fri
}

public class CalendarHoliday : BaseEntity
{
    public Guid CalendarId { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTime Date { get; set; }
    public bool IsRecurring { get; set; }
}

public class CalendarShift : BaseEntity
{
    public Guid CalendarId { get; set; }
    public string Name { get; set; } = string.Empty;
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
}

public class LocalizationProfile : BaseEntity
{
    public Guid? UserId { get; set; }
    public Guid? CompanyId { get; set; }
    public string DateFormat { get; set; } = "yyyy-MM-dd";
    public string TimeFormat { get; set; } = "HH:mm:ss";
    public string NumberFormat { get; set; } = "#,##0.00";
    public string DefaultTimeZone { get; set; } = "UTC";
}

public class CurrencyExchangeRate : BaseEntity
{
    public string SourceCurrency { get; set; } = "USD";
    public string TargetCurrency { get; set; } = "EUR";
    public decimal ExchangeRate { get; set; }
    public DateTime EffectiveDate { get; set; } = DateTime.UtcNow;
}

public class DataMigrationBatch : BaseEntity
{
    public string BatchNumber { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public int TotalRows { get; set; }
    public int ImportedRows { get; set; }
    public int FailedRows { get; set; }
    public string Status { get; set; } = "Completed";
    public string? RollbackDataJson { get; set; }
}

public class SystemHealthRecord : BaseEntity
{
    public string ComponentName { get; set; } = string.Empty;
    public string Status { get; set; } = "Healthy";
    public long LatencyMs { get; set; }
    public string Details { get; set; } = string.Empty;
    public DateTime CheckedAt { get; set; } = DateTime.UtcNow;
}

public class BackupPolicy : BaseEntity
{
    public string BackupType { get; set; } = "Full"; // Full, Differential, TransactionLog
    public string Frequency { get; set; } = "Daily";
    public int RetentionDays { get; set; } = 30;
    public bool IsEncrypted { get; set; } = true;
    public string DestinationPath { get; set; } = string.Empty;
}

public class BackupExecutionLog : BaseEntity
{
    public Guid PolicyId { get; set; }
    public string BackupType { get; set; } = "Full";
    public DateTime StartedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }
    public long SizeBytes { get; set; }
    public string Status { get; set; } = "Success";
    public string VerificationResult { get; set; } = "Verified";
}

public class DisasterRecoveryRecord : BaseEntity
{
    public string Scenario { get; set; } = string.Empty;
    public double RtoHours { get; set; }
    public double RpoHours { get; set; }
    public DateTime TestDate { get; set; } = DateTime.UtcNow;
    public string ResultSummary { get; set; } = "Passed";
    public string ApprovedBy { get; set; } = string.Empty;
}

public class ReleaseRecord : BaseEntity
{
    public string VersionNumber { get; set; } = "1.0.0";
    public DateTime ReleaseDate { get; set; } = DateTime.UtcNow;
    public string Summary { get; set; } = string.Empty;
    public string MigrationVersion { get; set; } = string.Empty;
    public string RollbackPlanNotes { get; set; } = string.Empty;
}
