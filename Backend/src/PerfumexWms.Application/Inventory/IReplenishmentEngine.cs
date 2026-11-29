namespace PerfumexWms.Application.Inventory;

public interface IReplenishmentEngine
{
    Task<IReadOnlyList<ReplenishmentTaskDto>> EvaluateAndGenerateTasksAsync(Guid warehouseId, string? strategy = null, CancellationToken cancellationToken = default);
    /// <summary>Read-only evaluation: the rules at or below their minimum and the FEFO source for each. Saves nothing.</summary>
    Task<IReadOnlyList<ReplenishmentNeedDto>> EvaluateNeedsAsync(Guid warehouseId, string? strategy = null, CancellationToken cancellationToken = default);
    Task<ReplenishmentTaskDto> ExecuteTaskAsync(ExecuteReplenishmentTaskRequest request, CancellationToken cancellationToken = default);
    /// <summary>The problems with a task request against the current stock; empty when it can be created.</summary>
    Task<IReadOnlyList<string>> ValidateTaskAsync(CreateReplenishmentTaskRequest request, CancellationToken cancellationToken = default);
    /// <summary>Creates one pending task (for example from an approved AI card). The stock moves when the operator scans it.</summary>
    Task<ReplenishmentTaskDto> CreateTaskAsync(CreateReplenishmentTaskRequest request, CancellationToken cancellationToken = default);
}

/// <summary>One replenishment move to create as a task. The source must hold the quantity free, in an available status.</summary>
public sealed record CreateReplenishmentTaskRequest(
    Guid WarehouseId,
    Guid ItemId,
    Guid FromLocationId,
    Guid ToLocationId,
    decimal Quantity,
    Guid? BatchId = null,
    Guid? RuleId = null,
    string Strategy = "AiCard",
    string? Notes = null);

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
    decimal ProposedQuantity,
    string? ItemName = null,
    string? ItemNameAr = null,
    /// <summary>A pending, assigned or in-progress task that already refills this location with this item.</summary>
    string? OpenTaskNumber = null);
