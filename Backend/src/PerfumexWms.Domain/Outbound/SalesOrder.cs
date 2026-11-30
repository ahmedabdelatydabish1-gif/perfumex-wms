using PerfumexWms.Domain.Common;
using PerfumexWms.Domain.MasterData;
using PerfumexWms.Domain.Reference;

namespace PerfumexWms.Domain.Outbound;

public enum SalesOrderStatus
{
    Draft = 1,
    Confirmed = 2,
    Allocated = 3,
    PartiallyPicked = 4,
    Picked = 5,
    Packed = 6,
    Shipped = 7,
    Delivered = 8,
    Cancelled = 9,
    PartiallyAllocated = 10,
    InPicking = 11
}

public enum SalesOrderPriority
{
    Low = 1,
    Normal = 2,
    High = 3,
    Critical = 4
}

public sealed class SalesOrder : BaseEntity
{
    private readonly List<SalesOrderLine> _lines = [];

    private SalesOrder() { }

    public SalesOrder(
        string orderNumber,
        Guid customerId,
        Guid warehouseId,
        DateTimeOffset orderDate,
        DateTimeOffset? requestedDeliveryDate = null,
        SalesOrderPriority priority = SalesOrderPriority.Normal,
        string? externalReference = null,
        string? batchRequirement = "Any",
        string? requiredBatchNumber = null,
        int minRemainingShelfLifeDays = 0,
        string? shippingInstructions = null,
        string? deliveryAddress = null,
        string? carrier = null,
        string? notes = null)
    {
        if (string.IsNullOrWhiteSpace(orderNumber)) throw new ArgumentException("Order number is required.", nameof(orderNumber));
        if (customerId == Guid.Empty) throw new ArgumentException("Customer ID is required.", nameof(customerId));
        if (warehouseId == Guid.Empty) throw new ArgumentException("Warehouse ID is required.", nameof(warehouseId));

        OrderNumber = orderNumber.Trim().ToUpperInvariant();
        CustomerId = customerId;
        WarehouseId = warehouseId;
        OrderDate = orderDate;
        RequestedDeliveryDate = requestedDeliveryDate;
        Priority = priority;
        Status = SalesOrderStatus.Draft;
        ExternalReference = string.IsNullOrWhiteSpace(externalReference) ? null : externalReference.Trim();
        BatchRequirement = string.IsNullOrWhiteSpace(batchRequirement) ? "Any" : batchRequirement.Trim();
        RequiredBatchNumber = string.IsNullOrWhiteSpace(requiredBatchNumber) ? null : requiredBatchNumber.Trim();
        MinRemainingShelfLifeDays = Math.Max(0, minRemainingShelfLifeDays);
        ShippingInstructions = string.IsNullOrWhiteSpace(shippingInstructions) ? null : shippingInstructions.Trim();
        DeliveryAddress = string.IsNullOrWhiteSpace(deliveryAddress) ? null : deliveryAddress.Trim();
        Carrier = string.IsNullOrWhiteSpace(carrier) ? null : carrier.Trim();
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
    }

    public string OrderNumber { get; private set; } = string.Empty;
    public string? ExternalReference { get; private set; }
    public Guid CustomerId { get; private set; }
    public Customer? Customer { get; private set; }
    public Guid WarehouseId { get; private set; }
    public DateTimeOffset OrderDate { get; private set; }
    public DateTimeOffset? RequestedDeliveryDate { get; private set; }
    public DateTimeOffset? PromisedDeliveryDate { get; private set; }
    public SalesOrderStatus Status { get; private set; } = SalesOrderStatus.Draft;
    public SalesOrderPriority Priority { get; private set; } = SalesOrderPriority.Normal;
    public string BatchRequirement { get; private set; } = "Any";
    public string? RequiredBatchNumber { get; private set; }
    public int MinRemainingShelfLifeDays { get; private set; }
    public string? ShippingInstructions { get; private set; }
    public string? DeliveryAddress { get; private set; }
    public string? Carrier { get; private set; }
    public decimal TotalQuantity { get; private set; }
    public decimal AllocatedQuantity { get; private set; }
    public decimal PickedQuantity { get; private set; }
    public decimal ShippedQuantity { get; private set; }
    public string? Notes { get; private set; }
    public string? CancellationReason { get; private set; }

    /// <summary>True when a person saved this draft from an AI extraction (CP-3, tasks20 T118); the person still decides everything after.</summary>
    public bool CreatedByAi { get; private set; }
    /// <summary>The uploaded document the AI read, when there was one.</summary>
    public Guid? SourceDocumentId { get; private set; }

    /// <summary>Who prepared the draft (the AI step, e.g. "AiExtract") and the user who confirmed and saved it (tasks20 T152, F71).</summary>
    public string? AiPreparedBy { get; private set; }
    public string? AiConfirmedBy { get; private set; }

    public void MarkCreatedByAi(Guid? sourceDocumentId, string preparedBy = "AiExtract", string? confirmedBy = null)
    {
        CreatedByAi = true;
        SourceDocumentId = sourceDocumentId;
        AiPreparedBy = preparedBy;
        AiConfirmedBy = confirmedBy;
    }
    /// <summary>ISO currency of the prices (tasks20 T122); set once, from config, before the lines.</summary>
    public string CurrencyCode { get; private set; } = "AED";
    /// <summary>The VAT rate in force when the order was made (0.05 = 5%); later config changes do not rewrite it.</summary>
    public decimal VatRate { get; private set; }
    public decimal Subtotal { get; private set; }
    public decimal VatTotal { get; private set; }
    public decimal GrandTotal { get; private set; }

    public void SetPricing(string currencyCode, decimal vatRate)
    {
        if (_lines.Count > 0) throw new InvalidOperationException("Set the currency and VAT rate before adding lines.");
        if (string.IsNullOrWhiteSpace(currencyCode) || currencyCode.Trim().Length != 3) throw new ArgumentException("Currency must be a 3-letter ISO code.", nameof(currencyCode));
        if (vatRate is < 0 or >= 1) throw new ArgumentOutOfRangeException(nameof(vatRate), "VAT rate must be from 0 to below 1.");
        CurrencyCode = currencyCode.Trim().ToUpperInvariant();
        VatRate = vatRate;
    }

    public int TotalLinesCount => _lines.Count;
    public void SetStatus(SalesOrderStatus status) => Status = status;

    public IReadOnlyCollection<SalesOrderLine> Lines => _lines.AsReadOnly();

    public SalesOrderLine AddLine(
        Guid itemId,
        decimal quantity,
        Guid uomId,
        Guid? productVariantId = null,
        string? specificBatchNumber = null,
        int minRemainingShelfLifeDays = 0,
        string? notes = null,
        decimal unitPrice = 0)
    {
        if (Status != SalesOrderStatus.Draft)
            throw new InvalidOperationException("Cannot modify lines on an order that is not in Draft status.");
        if (itemId == Guid.Empty) throw new ArgumentException("Item ID is required.", nameof(itemId));
        if (quantity <= 0) throw new ArgumentException("Quantity must be greater than zero.", nameof(quantity));
        if (uomId == Guid.Empty) throw new ArgumentException("UOM ID is required.", nameof(uomId));

        int nextLine = _lines.Count + 1;
        int effectiveShelfLife = Math.Max(minRemainingShelfLifeDays, MinRemainingShelfLifeDays);

        var line = new SalesOrderLine(
            Id,
            nextLine,
            itemId,
            quantity,
            uomId,
            productVariantId,
            specificBatchNumber ?? RequiredBatchNumber,
            effectiveShelfLife,
            notes);
        line.Price(unitPrice, VatRate);

        _lines.Add(line);
        RecalculateTotals();
        return line;
    }

    public void RecalculateTotals()
    {
        TotalQuantity = _lines.Sum(l => l.OrderedQuantity);
        AllocatedQuantity = _lines.Sum(l => l.AllocatedQuantity);
        PickedQuantity = _lines.Sum(l => l.PickedQuantity);
        ShippedQuantity = _lines.Sum(l => l.ShippedQuantity);
        Subtotal = _lines.Sum(l => l.NetAmount);
        VatTotal = _lines.Sum(l => l.VatAmount);
        GrandTotal = _lines.Sum(l => l.LineTotal);
    }

    /// <summary>True while the order waits for a credit release (tasks20 T124): it stays Draft and cannot be confirmed.</summary>
    public bool CreditHold { get; private set; }
    /// <summary>The customer's exposure with this order, and the limit, when the hold was placed.</summary>
    public decimal? CreditExposure { get; private set; }
    public decimal? CreditLimitAtCheck { get; private set; }
    public DateTime? CreditHoldAt { get; private set; }
    /// <summary>Who released the hold, when and why (tasks20 T125). A released order is not checked again.</summary>
    public string? CreditReleasedBy { get; private set; }
    public DateTime? CreditReleasedAt { get; private set; }
    public string? CreditReleaseReason { get; private set; }

    public void PlaceOnCreditHold(decimal exposure, decimal limit)
    {
        if (Status != SalesOrderStatus.Draft) throw new InvalidOperationException("Only a draft order can be put on credit hold.");
        CreditHold = true;
        CreditExposure = exposure;
        CreditLimitAtCheck = limit;
        CreditHoldAt = DateTime.UtcNow;
    }

    public void ReleaseCredit(string releasedBy, string reason)
    {
        if (!CreditHold) throw new InvalidOperationException("The order is not on credit hold.");
        if (string.IsNullOrWhiteSpace(releasedBy)) throw new ArgumentException("Who releases is required.", nameof(releasedBy));
        if (string.IsNullOrWhiteSpace(reason) || reason.Trim().Length < 5) throw new ArgumentException("A reason of at least 5 characters is required.", nameof(reason));
        CreditHold = false;
        CreditReleasedBy = releasedBy;
        CreditReleasedAt = DateTime.UtcNow;
        CreditReleaseReason = reason.Trim().Length > 500 ? reason.Trim()[..500] : reason.Trim();
    }

    public bool CreditReleased => CreditReleasedAt is not null;

    public void Confirm()
    {
        if (Status != SalesOrderStatus.Draft)
            throw new InvalidOperationException($"Cannot confirm order in status {Status}.");
        if (CreditHold)
            throw new InvalidOperationException("The order is on credit hold: release it first.");
        if (_lines.Count == 0)
            throw new InvalidOperationException("Cannot confirm order without lines.");

        Status = SalesOrderStatus.Confirmed;
    }

    public void MarkAllocated()
    {
        if (Status != SalesOrderStatus.Confirmed && Status != SalesOrderStatus.Allocated)
            throw new InvalidOperationException($"Invalid status transition from {Status} to Allocated.");

        Status = SalesOrderStatus.Allocated;
    }

    public void MarkPicking()
    {
        Status = SalesOrderStatus.PartiallyPicked;
    }

    public void MarkPicked()
    {
        Status = SalesOrderStatus.Picked;
    }

    public void MarkPacked()
    {
        Status = SalesOrderStatus.Packed;
    }

    public void MarkShipped()
    {
        Status = SalesOrderStatus.Shipped;
    }

    public void MarkDelivered()
    {
        Status = SalesOrderStatus.Delivered;
    }

    public void Cancel(string reason)
    {
        if (Status == SalesOrderStatus.Shipped || Status == SalesOrderStatus.Delivered)
            throw new InvalidOperationException("Cannot cancel an order that has already shipped or delivered.");

        Status = SalesOrderStatus.Cancelled;
        CancellationReason = reason;
        foreach (var line in _lines)
        {
            line.Cancel();
        }
    }
}

public sealed class SalesOrderLine : BaseEntity
{
    private SalesOrderLine() { }

    internal SalesOrderLine(
        Guid salesOrderId,
        int lineNumber,
        Guid itemId,
        decimal orderedQuantity,
        Guid uomId,
        Guid? productVariantId = null,
        string? specificBatchNumber = null,
        int minRemainingShelfLifeDays = 0,
        string? notes = null)
    {
        SalesOrderId = salesOrderId;
        LineNumber = lineNumber;
        ItemId = itemId;
        OrderedQuantity = orderedQuantity;
        UomId = uomId;
        ProductVariantId = productVariantId;
        SpecificBatchNumber = string.IsNullOrWhiteSpace(specificBatchNumber) ? null : specificBatchNumber.Trim();
        MinRemainingShelfLifeDays = Math.Max(0, minRemainingShelfLifeDays);
        Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        Status = "Open";
    }

    public Guid SalesOrderId { get; private set; }
    public SalesOrder? SalesOrder { get; private set; }
    public decimal UnitPrice { get; private set; }
    public decimal NetAmount { get; private set; }
    public decimal VatAmount { get; private set; }
    public decimal LineTotal { get; private set; }

    internal void Price(decimal unitPrice, decimal vatRate)
    {
        UnitPrice = unitPrice;
        (NetAmount, VatAmount, LineTotal) = SalesPricing.Line(OrderedQuantity, unitPrice, vatRate);
    }
    public int LineNumber { get; private set; }
    public Guid ItemId { get; private set; }
    public Item? Item { get; private set; }
    public Guid? ProductVariantId { get; private set; }
    public ProductVariant? ProductVariant { get; private set; }
    public decimal OrderedQuantity { get; private set; }
    public decimal AllocatedQuantity { get; private set; }
    public decimal PickedQuantity { get; private set; }
    public decimal ShippedQuantity { get; private set; }
    public Guid UomId { get; private set; }
    public Uom? Uom { get; private set; }
    public string? SpecificBatchNumber { get; private set; }
    public int MinRemainingShelfLifeDays { get; private set; }
    public string? Notes { get; private set; }
    public string Status { get; private set; } = "Open";

    public void Allocate(decimal qty) => RecordAllocation(qty);
    public void Deallocate(decimal qty)
    {
        AllocatedQuantity = Math.Max(0, AllocatedQuantity - qty);
        Status = AllocatedQuantity == 0 ? "Open" : "PartiallyAllocated";
    }
    public void Pick(decimal qty) => RecordPick(qty);
    public void Ship(decimal qty) => RecordShip(qty);

    public void RecordAllocation(decimal qty)
    {
        AllocatedQuantity = Math.Min(OrderedQuantity, AllocatedQuantity + qty);
        Status = AllocatedQuantity >= OrderedQuantity ? "Allocated" : "PartiallyAllocated";
    }

    public void RecordPick(decimal qty)
    {
        PickedQuantity = Math.Min(OrderedQuantity, PickedQuantity + qty);
        Status = PickedQuantity >= OrderedQuantity ? "Picked" : "PartiallyPicked";
    }

    public void RecordShip(decimal qty)
    {
        ShippedQuantity = Math.Min(OrderedQuantity, ShippedQuantity + qty);
        Status = ShippedQuantity >= OrderedQuantity ? "Shipped" : "PartiallyShipped";
    }

    public void Cancel()
    {
        Status = "Cancelled";
    }
}
