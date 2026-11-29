namespace PerfumexWms.Application.Inventory;

public interface IReplenishmentEngine
{
    Task<IReadOnlyList<ReplenishmentTaskDto>> EvaluateAndGenerateTasksAsync(Guid warehouseId, string? strategy = null, CancellationToken cancellationToken = default);
    /// <summary>Read-only evaluation: the rules at or below their minimum and the FEFO source for each. Saves nothing.</summary>
    Task<IReadOnlyList<ReplenishmentNeedDto>> EvaluateNeedsAsync(Guid warehouseId, string? strategy = null, CancellationToken cancellationToken = default);
    Task<ReplenishmentTaskDto> ExecuteTaskAsync(ExecuteReplenishmentTaskRequest request, CancellationToken cancellationToken = default);
}

/// <summary>One replenishment need: the rule, the stock at the destination, the FEFO source and the quantity a task would move.</summary>
public sealed record ReplenishmentNeedDto(
    Guid RuleId,
    string Strategy,
    int Priority,
    Guid ItemId,
    string? ItemSku,
    Guid? ProductVariantId,
    Guid DestinationLocationId,
    string? DestinationLocationCode,
    decimal DestinationQuantity,
    decimal MinQuantity,
    decimal MaxQuantity,
    decimal NeededQuantity,
    Guid? SourceLocationId,
    string? SourceLocationCode,
    Guid? SourceBatchId,
    string? SourceBatchNumber,
    DateTime? SourceExpiryDate,
    Guid? SourceUomId,
    decimal SourceAvailableQuantity,
    decimal ProposedQuantity);
