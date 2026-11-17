namespace PerfumexWms.Application.MasterData;

/// <summary>
/// Service to perform strict per-SKU UOM conversions.
/// No default or assumed conversion is used: each SKU must have an explicit conversion registered.
/// </summary>
public interface IUomConversionService
{
    Task<decimal> ConvertToBaseUomAsync(Guid itemId, Guid fromUomId, decimal quantity, CancellationToken cancellationToken = default);

    Task<decimal> ConvertAsync(Guid itemId, Guid fromUomId, Guid toUomId, decimal quantity, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ItemUomConversionDto>> GetConversionsForItemAsync(Guid itemId, CancellationToken cancellationToken = default);
}
