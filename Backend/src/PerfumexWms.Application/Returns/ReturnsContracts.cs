namespace PerfumexWms.Application.Returns;

public record CustomerReturnIntakeRequest(
    Guid WarehouseId,
    Guid SalesOrderId,
    Guid CustomerId,
    List<ReturnIntakeLineDto> Lines
);

public record ReturnIntakeLineDto(Guid ItemId, Guid? BatchId, decimal Quantity, string ReasonCode);

public record InspectReturnLineRequest(
    Guid ReturnLineId,
    string Condition,
    string DispositionDecision,
    string? Notes,
    string? PhotoUrl,
    // tasks20 T146: why it came back (cause analysis); required unless the item goes back to stock sealed.
    string? RootCause = null
);

public record DamageReportRequest(
    Guid WarehouseId,
    Guid ItemId,
    Guid? BatchId,
    Guid LocationId,
    decimal DamagedQuantity,
    string Reason,
    string? PhotoUrl
);

public record WriteOffRequest(
    Guid WarehouseId,
    Guid ItemId,
    Guid? BatchId,
    decimal Quantity,
    decimal TotalCostValue,
    string DisposalMethod
);

public record CustomerReturnDto(Guid Id, string RmaNumber, string Status, int TotalLines);
