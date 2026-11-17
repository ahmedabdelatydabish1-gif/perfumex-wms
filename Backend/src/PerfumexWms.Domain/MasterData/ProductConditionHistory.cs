using PerfumexWms.Domain.Common;

namespace PerfumexWms.Domain.MasterData;

/// <summary>
/// Immutable audit log of every stock condition transition (e.g. from New/Sealed to Damaged Packaging).
/// </summary>
public sealed class ProductConditionHistory : BaseEntity
{
    private ProductConditionHistory() { }

    public ProductConditionHistory(
        Guid? itemId,
        Guid? variantId,
        string? batchNumber,
        string oldConditionCode,
        string newConditionCode,
        string? reason,
        string? changedByUser)
    {
        ItemId = itemId;
        VariantId = variantId;
        BatchNumber = batchNumber?.Trim();
        OldConditionCode = oldConditionCode.Trim().ToUpperInvariant();
        NewConditionCode = newConditionCode.Trim().ToUpperInvariant();
        Reason = reason?.Trim();
        ChangedByUser = changedByUser;
        ChangedAt = DateTime.UtcNow;
    }

    public Guid? ItemId { get; private set; }
    public Guid? VariantId { get; private set; }
    public string? BatchNumber { get; private set; }
    public string OldConditionCode { get; private set; } = string.Empty;
    public string NewConditionCode { get; private set; } = string.Empty;
    public string? Reason { get; private set; }
    public string? ChangedByUser { get; private set; }
    public DateTime ChangedAt { get; private set; }
}
