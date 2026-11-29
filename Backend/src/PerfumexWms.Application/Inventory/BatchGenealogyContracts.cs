namespace PerfumexWms.Application.Inventory;

/// <summary>A batch as the genealogy page shows it.</summary>
public sealed record GenealogyBatchDto(Guid Id, string Number, Guid ItemId, string ItemSku, string ItemName, DateTime? ExpiryDate, string QcStatus, string Status);

/// <summary>A batch linked to the one asked about through a production order: issued to it (raw) or received from it (finished).</summary>
public sealed record GenealogyLinkDto(GenealogyBatchDto Batch, string ProductionOrderRef, decimal Quantity, string Document);

/// <summary>A customer order that holds stock of the batch (or of a finished batch made from it).</summary>
public sealed record GenealogyCustomerDto(Guid CustomerId, string CustomerCode, string CustomerName, Guid SalesOrderId, string OrderNumber, string OrderStatus,
    string BatchNumber, decimal Quantity);

/// <summary>
/// GET /api/v1/batches/{id}/genealogy (tasks20 T129, F28): the raw lots that went into the batch, the finished batches made from it,
/// and the customers whose orders hold any of them, on one page. Built from the production issue and receipt documents (same
/// production order reference) and the allocations; only recorded links are shown.
/// </summary>
public sealed record BatchGenealogyDto(
    GenealogyBatchDto Batch,
    IReadOnlyList<string> ProductionOrders,
    IReadOnlyList<GenealogyLinkDto> RawLots,
    IReadOnlyList<GenealogyLinkDto> FinishedBatches,
    IReadOnlyList<GenealogyCustomerDto> Customers);

public interface IBatchGenealogyService
{
    Task<BatchGenealogyDto> GetAsync(Guid batchId, CancellationToken ct = default);
}
