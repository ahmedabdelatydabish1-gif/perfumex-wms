using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Warehouses;
public sealed class StorageCompatibilityException : BaseEntity
{
 private StorageCompatibilityException() { }
 public StorageCompatibilityException(Guid locationId, Guid? itemId, string operation, string reason, string? actor = null)
 { LocationId=locationId; ItemId=itemId; Operation=operation.Trim(); Reason=reason.Trim(); Actor=actor; OccurredAt=DateTime.UtcNow; }
 public Guid LocationId {get;private set;} public Guid? ItemId {get;private set;} public string Operation {get;private set;} = string.Empty; public string Reason {get;private set;} = string.Empty; public string? Actor {get;private set;} public DateTime OccurredAt {get;private set;}
}
