namespace PerfumexWms.Application.Production;

public record CreateProductionIssueRequest(
    Guid WarehouseId,
    string ProductionOrderRef,
    List<ProductionIssueLineDto> Lines
);

public record ProductionIssueLineDto(Guid ItemId, Guid? BatchId, Guid LocationId, decimal Quantity);

public record CreateProductionReturnRequest(
    Guid WarehouseId,
    string ProductionOrderRef,
    string ReturnReason,
    List<ProductionReturnLineDto> Lines
);

public record ProductionReturnLineDto(Guid ItemId, Guid? BatchId, decimal Quantity, string Condition);

public record CreateProductionReceiptRequest(
    Guid WarehouseId,
    string ProductionOrderRef,
    List<ProductionReceiptLineDto> Lines
);

public record ProductionReceiptLineDto(
    Guid FinishedItemId,
    string BatchNumber,
    decimal Quantity,
    DateTime ExpiryDate,
    Guid QcLocationId
);

public record ProductionSummaryDto(string Type, string Reference, string Status, int LineCount);
