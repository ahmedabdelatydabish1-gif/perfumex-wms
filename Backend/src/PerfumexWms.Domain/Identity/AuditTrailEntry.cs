namespace PerfumexWms.Domain.Identity;
/// <summary>Append-only audit event. It deliberately has no update or delete API.</summary>
public sealed class AuditTrailEntry
{
    private AuditTrailEntry()
    {
    }
    public AuditTrailEntry(Guid id, DateTime at, string? actor, string? session, string? ip, string entity, string module, string record, string operation, string? oldJson, string? newJson, string? reason, Guid? company, Guid? branch, Guid? warehouse)
    {
        Id = id;
        OccurredAtUtc = at;
        ActorUserId = Limit(actor, 100);
        SessionId = Limit(session, 100);
        IpAddress = Limit(ip, 64);
        EntityName = Limit(entity, 200)!;
        Module = Limit(module, 100)!;
        RecordId = Limit(record, 200)!;
        Operation = Limit(operation, 20)!;
        OldValuesJson = oldJson;
        NewValuesJson = newJson;
        Reason = Limit(reason, 500);
        CompanyId = company;
        BranchId = branch;
        WarehouseId = warehouse;
    }
    public Guid Id
    {
        get; private set;
    }
    public DateTime OccurredAtUtc
    {
        get; private set;
    }
    public string? ActorUserId
    {
        get; private set;
    }
    public string? SessionId
    {
        get; private set;
    }
    public string? IpAddress
    {
        get; private set;
    }
    public string EntityName { get; private set; } = string.Empty; public string Module { get; private set; } = string.Empty; public string RecordId { get; private set; } = string.Empty; public string Operation { get; private set; } = string.Empty; public string? OldValuesJson
    {
        get; private set;
    }
    public string? NewValuesJson
    {
        get; private set;
    }
    public string? Reason
    {
        get; private set;
    }
    public Guid? CompanyId
    {
        get; private set;
    }
    public Guid? BranchId
    {
        get; private set;
    }
    public Guid? WarehouseId
    {
        get; private set;
    }
    private static string? Limit(string? v, int n) => string.IsNullOrWhiteSpace(v) ? null : v.Trim()[..Math.Min(v.Trim().Length, n)];
}
