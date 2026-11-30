namespace PerfumexWms.Application.Inventory;

/// <summary>
/// The flammable load of a zone against its licensed limit (tasks20 T138, F17). <see cref="Level"/> is Ok, Warning (80% or more
/// after the incoming quantity) or Exceeded (above the limit); NoLimit when the zone has none.
/// </summary>
public sealed record HazardLoadDto(Guid ZoneId, string ZoneCode, decimal? Limit, decimal Current, decimal Incoming, decimal After, decimal? PercentAfter, string Level);

public interface IHazardLimitService
{
    Task<HazardLoadDto> CheckAsync(Guid zoneId, decimal incoming, CancellationToken ct = default);
}
