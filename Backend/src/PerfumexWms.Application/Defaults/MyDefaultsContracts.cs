namespace PerfumexWms.Application.Defaults;

/// <summary>The caller's defaults. Company, branch and warehouse are only returned when they are inside the caller's scope.</summary>
public sealed record MyDefaultsResponse(
    Guid? CompanyId,
    Guid? BranchId,
    Guid? WarehouseId,
    string? CurrencyCode,
    string Language,
    string TimeZoneId,
    string ShiftCode);

public interface IMyDefaultsService
{
    Task<MyDefaultsResponse> GetAsync(CancellationToken cancellationToken = default);
}

/// <summary>Time zone and shift used when the system has no per-user value yet. Bound from the MyDefaults configuration section.</summary>
public sealed class MyDefaultsOptions
{
    public const string SectionName = "MyDefaults";

    public string TimeZoneId { get; set; } = "Africa/Cairo";

    public string ShiftCode { get; set; } = "DAY";
}
