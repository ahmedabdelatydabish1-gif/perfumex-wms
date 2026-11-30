namespace PerfumexWms.Application.Reports;

/// <summary>The ten BRD KPIs, each with one definition and one source (tasks20 T151).</summary>
public interface IBrdKpiService
{
    Task<IReadOnlyList<BrdKpiDto>> GetAsync(Guid? warehouseId, DateTime from, DateTime to, CancellationToken ct = default);
}

/// <summary>Value is null when the source has no data for the period. Numerator and denominator show how it was computed.</summary>
public sealed record BrdKpiDto(string Code, string Definition, string Source, decimal? Value, decimal Numerator, decimal? Denominator, string Unit);
