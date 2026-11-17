using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Warehouses;
public sealed class LocationAccessLog : BaseEntity
{
 private LocationAccessLog() { }
 public LocationAccessLog(Guid locationId, string userId, string operation, bool wasAllowed, string? reason = null)
 { LocationId=locationId; UserId=userId.Trim(); Operation=operation.Trim(); WasAllowed=wasAllowed; Reason=reason; OccurredAt=DateTime.UtcNow; }
 public Guid LocationId {get;private set;} public string UserId {get;private set;} = string.Empty; public string Operation {get;private set;} = string.Empty; public bool WasAllowed {get;private set;} public string? Reason {get;private set;} public DateTime OccurredAt {get;private set;}
}
