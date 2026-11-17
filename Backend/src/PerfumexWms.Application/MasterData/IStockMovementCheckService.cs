namespace PerfumexWms.Application.MasterData;

/// <summary>
/// Checks whether posted stock ledger movements exist for an SKU.
/// Used to guard against changing packaging definitions and UOM conversion factors once stock is moved.
/// </summary>
public interface IStockMovementCheckService
{
    Task<bool> HasStockMovementsAsync(Guid itemId, CancellationToken cancellationToken = default);
}
