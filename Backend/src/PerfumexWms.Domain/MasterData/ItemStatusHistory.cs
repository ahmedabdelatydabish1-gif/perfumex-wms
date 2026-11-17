using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Status audit trail for an Item (e.g. Active -> Inactive with reason).
/// </summary>
public sealed class ItemStatusHistory : BaseEntity
{
    private ItemStatusHistory() { }

    public ItemStatusHistory(Guid itemId, string oldStatus, string newStatus, string? reason, string? changedByUser)
    {
        ItemId = itemId;
        OldStatus = oldStatus;
        NewStatus = newStatus;
        Reason = reason?.Trim();
        ChangedByUser = changedByUser;
        ChangedAt = DateTime.UtcNow;
    }

    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }
    public string OldStatus { get; private set; } = string.Empty;
    public string NewStatus { get; private set; } = string.Empty;
    public string? Reason { get; private set; }
    public string? ChangedByUser { get; private set; }
    public DateTime ChangedAt { get; private set; }
}
