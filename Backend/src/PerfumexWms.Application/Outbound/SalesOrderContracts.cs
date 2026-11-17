using System.ComponentModel.DataAnnotations;

namespace PerfumexWms.Application.Outbound;

public record SalesOrderDto(
    Guid Id,
    string OrderNumber,
    string? ExternalReference,
    Guid CustomerId,
    string CustomerCode,
    string CustomerName,
    Guid WarehouseId,
    string WarehouseName,
    DateTimeOffset OrderDate,
    DateTimeOffset? RequestedDeliveryDate,
    string Status,
    string Priority,
    string BatchRequirement,
    string? RequiredBatchNumber,
    int MinRemainingShelfLifeDays,
    string? ShippingInstructions,
    string? DeliveryAddress,
    string? Carrier,
    decimal TotalQuantity,
    decimal AllocatedQuantity,
    decimal PickedQuantity,
    decimal ShippedQuantity,
    string? Notes,
    IReadOnlyCollection<SalesOrderLineDto> Lines);

public record SalesOrderLineDto(
    Guid Id,
    int LineNumber,
    Guid ItemId,
    string ItemSku,
    string ItemName,
    Guid? ProductVariantId,
    string? VariantName,
    decimal OrderedQuantity,
    decimal AllocatedQuantity,
    decimal PickedQuantity,
    decimal ShippedQuantity,
    Guid UomId,
    string UomCode,
    string? SpecificBatchNumber,
    int MinRemainingShelfLifeDays,
    string? Notes,
    string Status);

public record CreateSalesOrderRequest(
    [Required] Guid CustomerId,
    [Required] Guid WarehouseId,
    DateTimeOffset? OrderDate,
    DateTimeOffset? RequestedDeliveryDate,
    string? Priority,
    string? ExternalReference,
    string? BatchRequirement,
    string? RequiredBatchNumber,
    int? MinRemainingShelfLifeDays,
    string? ShippingInstructions,
    string? DeliveryAddress,
    string? Carrier,
    string? Notes,
    [Required] IReadOnlyCollection<CreateSalesOrderLineRequest> Lines);

public record CreateSalesOrderLineRequest(
    [Required] Guid ItemId,
    [Required] decimal Quantity,
    [Required] Guid UomId,
    Guid? ProductVariantId,
    string? SpecificBatchNumber,
    int? MinRemainingShelfLifeDays,
    string? Notes);

public record ImportSalesOrderRequest(
    [Required] string ExternalReference,
    string? CustomerCode,
    Guid? CustomerId,
    Guid? WarehouseId,
    DateTimeOffset? OrderDate,
    DateTimeOffset? RequestedDeliveryDate,
    string? Priority,
    string? BatchRequirement,
    int? MinRemainingShelfLifeDays,
    string? ShippingInstructions,
    string? DeliveryAddress,
    string? Carrier,
    string? Notes,
    [Required] IReadOnlyCollection<CreateSalesOrderLineRequest> Lines);

public record ImportSalesOrdersBatchRequest(
    [Required] IReadOnlyCollection<ImportSalesOrderRequest> Orders);

public record ImportSalesOrderResultDto(
    string ExternalReference,
    bool Success,
    bool AlreadyExisted,
    Guid? SalesOrderId,
    string? OrderNumber,
    string? ErrorMessage);

public record SalesOrderFilter(
    Guid? CustomerId = null,
    Guid? WarehouseId = null,
    string? Status = null,
    string? Priority = null,
    string? ExternalReference = null,
    DateTimeOffset? FromDate = null,
    DateTimeOffset? ToDate = null,
    string? SearchTerm = null);
