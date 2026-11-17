using PerfumexWms.Domain.Common;
namespace PerfumexWms.Domain.Warehouses;
public sealed class StorageCompatibilityRule : BaseEntity
{
 private StorageCompatibilityRule() { }
 public StorageCompatibilityRule(string categoryId, string storageType, bool isCompatible, string? hazardClass = null, string? reason = null)
 { CategoryId=categoryId.Trim(); StorageType=storageType.Trim(); IsCompatible=isCompatible; HazardClass=hazardClass?.Trim(); Reason=reason?.Trim(); IsActive=true; }
 public string CategoryId {get;private set;} = string.Empty; public string StorageType {get;private set;} = string.Empty; public bool IsCompatible {get;private set;} public string? HazardClass {get;private set;} public string? Reason {get;private set;} public bool IsActive {get;private set;}
}
