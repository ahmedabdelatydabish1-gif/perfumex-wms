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
    IReadOnlyCollection<SalesOrderLineDto> Lines,
    string CurrencyCode = "AED",
    decimal VatRate = 0,
    decimal Subtotal = 0,
    decimal VatTotal = 0,
    decimal GrandTotal = 0,
    bool CreditHold = false,
    decimal? CreditExposure = null,
    decimal? CreditLimitAtCheck = null,
    string? CreditReleasedBy = null,
    DateTime? CreditReleasedAt = null,
    string? CreditReleaseReason = null);

/// <summary>POST /api/v1/sales-orders/{id}/credit-release (tasks20 T125).</summary>
public sealed record ReleaseCreditRequest(string Reason);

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
    string Status,
    decimal UnitPrice = 0,
    decimal NetAmount = 0,
    decimal VatAmount = 0,
    decimal LineTotal = 0);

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
    string? Notes,
    // Selling price per unit in the order currency (tasks20 T122). Null: the item's list price; neither: refused.
    decimal? UnitPrice = null);

/// <summary>The sales currency and VAT rate (config section "Sales"; tasks20 T122). UAE: AED and 5%.</summary>
public sealed class SalesOptions
{
    public const string SectionName = "Sales";
    public string CurrencyCode { get; set; } = "AED";
    public decimal VatRate { get; set; } = 0.05m;
}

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
